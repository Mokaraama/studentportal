import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"
import { pusher } from "@/lib/pusher"

// Define types for the response data
// type ConversationResponse = {
//   id: string
//   subject: string | null
//   status: string
//   departmentType: string
//   requestType: string
//   priority: string
//   isActive: boolean
//   createdAt: Date
//   updatedAt: Date
//   lastMessageAt: Date | null
//   lastMessageText: string | null
//   student: {
//     name: string
//     studentCode: string
//     faculty: string
//     currentSemester: number
//   }
//   assignedAdmin: {
//     id: string
//     name: string
//     user: {
//       email: string
//     }
//   } | null
//   messages: Array<{
//     text: string
//     createdAt: Date
//     senderId: string
//     status: string
//     sender: {
//       role: string
//     }
//   }>
//   unreadCount?: number
// }

const createConversationSchema = z.object({
  departmentType: z.enum(["IT", "FINANCE", "ACADEMIC", "ADMINISTRATION", "ADMISSION", "EXAMINATION"]),
  requestType: z.enum(["LOST_ID", "TRANSCRIPT_REQUEST", "FEE_ISSUE", "COURSE_REGISTRATION", "GRADE_ISSUE", "SCHEDULE_CONFLICT", "WITHDRAWAL_REQUEST", "TRANSFER_REQUEST", "COMPLAINT", "SUGGESTION", "INFORMATION_REQUEST", "TECHNICAL_SUPPORT", "LIBRARY_ISSUE", "HOSTEL_ISSUE", "OTHER"]),
  subject: z.string().min(1).max(200),
  message: z.string().min(1).max(2000),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional().default("NORMAL"),
  assignedAdminId: z.string().optional(),
})

// Note: admin email listing moved to /api/helpdesk/admin-emails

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

    let conversations

    if (user.role === "STUDENT") {
      // Robust student resolution: try studentCode from token, then student.id, then userId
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

      conversations = await prisma.helpdeskConversation.findMany({
        where: { studentCode: student.studentCode },
        include: {
          student: {
            select: {
              name: true,
              studentCode: true,
              faculty: true,
              currentSemester: true
            }
          },
          assignedAdmin: {
            select: {
              id: true,
              name: true,
              user: {
                select: { email: true }
              }
            }
          },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              text: true,
              createdAt: true,
              senderId: true,
              status: true,
              sender: {
                select: { role: true }
              }
            }
          }
        },
        orderBy: { updatedAt: 'desc' }
      })

    } else if (user.role === "ADMIN" || user.role === "SUPERADMIN") {
      // Both ADMIN and SUPERADMIN: only conversations assigned to them
      const admin = await prisma.admin.findUnique({ where: { userId: user.userId }, select: { id: true } })
      if (!admin) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Admin profile not found" } },
          { status: 403 }
        )
      }
      const whereClause = { assignedAdminId: admin.id }

      conversations = await prisma.helpdeskConversation.findMany({
        where: whereClause,
        include: {
          student: {
            select: {
              name: true,
              studentCode: true,
              faculty: true,
              currentSemester: true
            }
          },
          assignedAdmin: {
            select: {
              id: true,
              name: true,
              user: {
                select: { email: true }
              }
            }
          },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              text: true,
              createdAt: true,
              senderId: true,
              status: true,
              sender: {
                select: { role: true }
              }
            }
          }
        },
        orderBy: { updatedAt: 'desc' }
      })
    } else {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
        { status: 403 }
      )
    }

    // Calculate unread counts for admin users
    const conversationsWithUnread = await Promise.all(
      conversations.map(async (conversation) => {
        let unreadCount = 0
        
        if (user.role === "ADMIN" || user.role === "SUPERADMIN") {
          unreadCount = await prisma.helpdeskMessage.count({
            where: {
              conversationId: conversation.id,
              status: {
                in: ["SENT", "DELIVERED"]
              },
              sender: {
                role: "STUDENT"
              }
            }
          })
        }

        return {
          ...conversation,
          unreadCount
        }
      })
    )

    return NextResponse.json({
      success: true,
      data: { conversations: conversationsWithUnread }
    })

  } catch (error) {
    console.error("Error fetching conversations:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to fetch conversations" } },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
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

    // Only students can create conversations
    if (user.role !== "STUDENT") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only students can create conversations" } },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { departmentType, requestType, subject, message, priority, assignedAdminId } = createConversationSchema.parse(body)

    // Find the student
    // Robust student resolution: token studentCode -> student.id -> user.userId
    let student: { studentCode: string; name: string } | null = null
    if (user.studentCode) {
      student = await prisma.student.findUnique({
        where: { studentCode: user.studentCode },
        select: { studentCode: true, name: true }
      })
    }
    if (!student) {
      student = await prisma.student.findUnique({
        where: { id: user.id },
        select: { studentCode: true, name: true }
      })
    }
    if (!student) {
      student = await prisma.student.findUnique({
        where: { userId: user.userId },
        select: { studentCode: true, name: true }
      })
    }

    if (!student) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Student not found" } },
        { status: 404 }
      )
    }

    // Note: allow multiple active conversations per department, different admins

    // Find available admin - use selected admin if provided, otherwise get any active admin
    let assignedAdmin;
    
    if (assignedAdminId) {
      // Verify the selected admin exists and is active
      assignedAdmin = await prisma.admin.findFirst({
        where: {
          id: assignedAdminId,
          user: {
            isActive: true,
            role: "ADMIN"
          }
        },
        select: { id: true, name: true }
      });
      
      if (!assignedAdmin) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "Selected admin is not available" } },
          { status: 404 }
        )
      }
    } else {
      // Fallback to any available admin
      assignedAdmin = await prisma.admin.findFirst({
        where: {
          user: {
            isActive: true,
            role: "ADMIN"
          }
        },
        select: { id: true, name: true }
      })
      
      if (!assignedAdmin) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "No admin available to handle your request" } },
          { status: 404 }
        )
      }
    }

    // Prevent duplicate active conversation with the same admin (regardless of department)
    const duplicateWithSameAdmin = await prisma.helpdeskConversation.findFirst({
      where: {
        studentCode: student.studentCode,
        assignedAdminId: assignedAdmin.id,
        isActive: true
      },
      include: {
        assignedAdmin: {
          select: {
            name: true,
            user: {
              select: { email: true }
            }
          }
        }
      }
    })

    if (duplicateWithSameAdmin) {
      return NextResponse.json(
        { 
          success: false, 
          error: { 
            code: "CONFLICT", 
            message: `You already have an active conversation with ${duplicateWithSameAdmin.assignedAdmin?.name || duplicateWithSameAdmin.assignedAdmin?.user?.email || "this admin"}. Please continue that conversation instead.`,
            existingConversationId: duplicateWithSameAdmin.id
          } 
        },
        { status: 409 }
      )
    }

    // Create the conversation
    const conversation = await prisma.helpdeskConversation.create({
      data: {
        subject,
        studentCode: student.studentCode,
        assignedAdminId: assignedAdmin.id,
        departmentType,
        requestType,
        priority: priority ? (priority === "LOW" ? 1 : priority === "NORMAL" ? 2 : priority === "HIGH" ? 3 : 4) : 2,
        status: "OPEN",
        isActive: true,
        lastMessageText: message,
        lastMessageAt: new Date()
      },
      include: {
        student: {
          select: {
            name: true,
            studentCode: true,
            faculty: true,
            currentSemester: true
          }
        },
        assignedAdmin: {
          select: {
            id: true,
            name: true,
            user: {
              select: { email: true }
            }
          }
        }
      }
    })

    // Create the first message
    const firstMessage = await prisma.helpdeskMessage.create({
      data: {
        text: message,
        conversationId: conversation.id,
        senderId: user.userId,
        status: "SENT",
        isSystem: false
      }
    })

    // Removed global admin notification for helpdesk.
    // Helpdesk updates are handled via real-time events and helpdesk UI.

    // Trigger real-time update for admin dashboard (non-blocking)
    try {
      await pusher.trigger(`admin-helpdesk`, "new-conversation", {
        conversation: {
          ...conversation,
          messages: [firstMessage]
        }
      })
    } catch (e) {
      console.warn("pusher trigger failed: admin-helpdesk new-conversation", e)
    }

    // Also trigger for the specific conversation channel (non-blocking)
    try {
      await pusher.trigger(`conversation-${conversation.id}`, "new-message", {
        id: firstMessage.id,
        text: firstMessage.text,
        senderId: firstMessage.senderId,
        senderRole: user.role,
        senderName: student.name,
        status: firstMessage.status,
        deliveredAt: firstMessage.deliveredAt,
        seenAt: firstMessage.seenAt,
        isSystem: firstMessage.isSystem,
        createdAt: firstMessage.createdAt,
        updatedAt: firstMessage.updatedAt
      })
    } catch (e) {
      console.warn("pusher trigger failed: conversation new-message", e)
    }

    return NextResponse.json({
      success: true,
      data: {
        conversation: {
          ...conversation,
          messages: [firstMessage]
        }
      }
    })

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid input", details: error.errors } },
        { status: 400 }
      )
    }
    
    console.error("Error creating conversation:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to create conversation" } },
      { status: 500 }
    )
  }
}