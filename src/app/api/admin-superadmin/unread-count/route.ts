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
      adminName: string
      adminEmail: string
    }> = []

    if (user.role === "SUPERADMIN") {
      const superadmin = await prisma.admin.findUnique({
        where: { userId: user.userId },
        select: { id: true }
      })

      if (!superadmin) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "Superadmin profile not found" } },
          { status: 404 }
        )
      }

      const conversations = await prisma.adminSuperadminConversation.findMany({
        where: {
          superadminId: superadmin.id,
          isActive: true
        },
        select: {
          id: true,
          lastMessageAt: true,
          admin: {
            select: {
              id: true,
              name: true,
              user: {
                select: { email: true }
              }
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
          adminName: conv.admin.name,
          adminEmail: conv.admin.user.email || "No email"
        }))
    } else if (user.role === "ADMIN") {
      // For admins, count unread messages from superadmins
      const admin = await prisma.admin.findUnique({ 
        where: { userId: user.userId }, 
        select: { id: true } 
      })
      
      if (!admin) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "Admin not found" } },
          { status: 404 }
        )
      }

      const conversations = await prisma.adminSuperadminConversation.findMany({
        where: {
          adminId: admin.id,
          isActive: true
        },
        select: {
          id: true,
          lastMessageAt: true,
          superadmin: {
            select: {
              id: true,
              name: true,
              user: {
                select: { email: true }
              }
            }
          },
          messages: {
            where: {
              status: {
                in: ["SENT", "DELIVERED"]
              },
              sender: {
                role: "SUPERADMIN"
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
          adminName: conv.superadmin.name,
          adminEmail: conv.superadmin.user.email || "No email"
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
    console.error("Error getting admin-superadmin unread count:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to get unread count" } },
      { status: 500 }
    )
  }
}