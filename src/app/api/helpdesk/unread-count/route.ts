import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get("authorization")?.replace("Bearer ", "")
    if (!token) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "No token provided" } },
        { status: 401 }
      )
    }

    const user = await verifyToken(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Invalid token" } },
        { status: 401 }
      )
    }

    let unreadCount = 0
    let conversationsWithUnread: Array<{
      conversationId: string
      count: number
      lastMessageAt: Date
      subject: string
      studentName: string
      studentCode: string
    }> = []

    if (user.role === "STUDENT") {
      // Get student's studentCode reliably
      let student: { studentCode: string } | null = null
      if (user.studentCode) {
        student = await prisma.student.findUnique({
          where: { studentCode: user.studentCode },
          select: { studentCode: true }
        })
      }
      if (!student) {
        student = await prisma.student.findUnique({
          where: { id: user.id },
          select: { studentCode: true }
        })
      }
      if (!student) {
        student = await prisma.student.findUnique({
          where: { userId: user.userId },
          select: { studentCode: true }
        })
      }

      if (!student) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "Student not found" } },
          { status: 404 }
        )
      }

      // Count unread messages from admins in student's conversations
      const conversations = await prisma.helpdeskConversation.findMany({
        where: {
          studentCode: student.studentCode,
          isActive: true
        },
        select: {
          id: true,
          subject: true,
          lastMessageAt: true,
          student: {
            select: {
              name: true,
              studentCode: true
            }
          },
          messages: {
            where: {
              status: {
                in: ["SENT", "DELIVERED"]
              },
              sender: {
                role: "ADMIN"
              }
            },
            select: {
              id: true
            }
          }
        },
        orderBy: {
          lastMessageAt: "desc"
        }
      })

      unreadCount = conversations.reduce((total, conv) => total + conv.messages.length, 0)
      
      conversationsWithUnread = conversations
        .filter(conv => conv.messages.length > 0)
        .map(conv => ({
          conversationId: conv.id,
          count: conv.messages.length,
          lastMessageAt: conv.lastMessageAt || new Date(),
          subject: conv.subject || "No Subject",
          studentName: conv.student.name,
          studentCode: conv.student.studentCode 
        }))
    } else if (user.role === "ADMIN" || user.role === "SUPERADMIN") {
      // For admins, count unread messages from students
      // Resolve assigned admin id for ADMIN role using user.userId
      let adminId: string | undefined
      if (user.role === "ADMIN") {
        const admin = await prisma.admin.findUnique({ where: { userId: user.userId }, select: { id: true } })
        if (!admin) {
          return NextResponse.json(
            { success: false, error: { code: "NOT_FOUND", message: "Admin not found" } },
            { status: 404 }
          )
        }
        adminId = admin.id
      }

      const conversations = await prisma.helpdeskConversation.findMany({
        where: {
          isActive: true,
          ...(adminId ? { assignedAdminId: adminId } : {})
        },
        select: {
          id: true,
          subject: true,
          lastMessageAt: true,
          student: {
            select: {
              name: true,
              studentCode: true
            }
          },
          messages: {
            where: {
              status: {
                in: ["SENT", "DELIVERED"]
              },
              sender: {
                role: "STUDENT"
              }
            },
            select: {
              id: true
            }
          }
        },
        orderBy: {
          lastMessageAt: "desc"
        }
      })

      unreadCount = conversations.reduce((total, conv) => total + conv.messages.length, 0)
      
      conversationsWithUnread = conversations
        .filter(conv => conv.messages.length > 0)
        .map(conv => ({
          conversationId: conv.id,
          count: conv.messages.length,
          lastMessageAt: conv.lastMessageAt || new Date(),
          subject: conv.subject || "No Subject",
          studentName: conv.student.name,
          studentCode: conv.student.studentCode
        }))
    }

    return NextResponse.json({
      success: true,
      data: {
        totalUnread: unreadCount,
        conversationsWithUnread
      }
    })

  } catch (error) {
    console.error("Error getting unread count:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get unread count" } },
      { status: 500 }
    )
  }
}