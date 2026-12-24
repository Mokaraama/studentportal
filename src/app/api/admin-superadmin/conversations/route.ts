import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"
import { pusher } from "@/lib/pusher"

const createConversationSchema = z.object({
  subject: z.string().min(1).max(200),
  message: z.string().min(1).max(2000),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional().default("NORMAL"),
  superadminId: z.string().optional(), 
})

export async function GET(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Invalid token" } },
        { status: 401 }
      )
    }

    let conversations

    if (user.role === "ADMIN") {
      // Get admin profile
      const admin = await prisma.admin.findUnique({ 
        where: { userId: user.userId }, 
        select: { id: true } 
      })
      
      if (!admin) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Admin profile not found" } },
          { status: 403 }
        )
      }

      // Get conversations where this admin is the admin participant
      conversations = await prisma.adminSuperadminConversation.findMany({
        where: { adminId: admin.id },
        include: {
          admin: {
            select: {
              id: true,
              name: true,
              user: {
                select: { email: true }
              }
            }
          },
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

    } else if (user.role === "SUPERADMIN") {
      // Ensure superadmin has an admin profile; create on demand if missing
      let superadmin = await prisma.admin.findUnique({ 
        where: { userId: user.userId }, 
        select: { id: true } 
      })
      
      if (!superadmin) {
        const requester = await prisma.user.findUnique({
          where: { id: user.userId },
          select: { email: true }
        })
        const created = await prisma.admin.create({
          data: { userId: user.userId, name: requester?.email || "Superadmin" },
          select: { id: true }
        })
        superadmin = created
      }

      // Get conversations where this superadmin is the superadmin participant
      conversations = await prisma.adminSuperadminConversation.findMany({
        where: { superadminId: superadmin.id },
        include: {
          admin: {
            select: {
              id: true,
              name: true,
              user: {
                select: { email: true }
              }
            }
          },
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

    // Calculate unread counts
    const conversationsWithUnread = await Promise.all(
      conversations.map(async (conversation) => {
        let unreadCount = 0
        
        if (user.role === "ADMIN") {
          // Count messages from superadmin that are not seen
          unreadCount = await prisma.adminSuperadminMessage.count({
            where: {
              conversationId: conversation.id,
              status: {
                in: ["SENT", "DELIVERED"]
              },
              sender: {
                role: "SUPERADMIN"
              }
            }
          })
        } else if (user.role === "SUPERADMIN") {
          // Count messages from admin that are not seen
          unreadCount = await prisma.adminSuperadminMessage.count({
            where: {
              conversationId: conversation.id,
              status: {
                in: ["SENT", "DELIVERED"]
              },
              sender: {
                role: "ADMIN"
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
    console.error("Error fetching admin-superadmin conversations:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to fetch conversations" } },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Invalid token" } },
        { status: 401 }
      )
    }

    // Only admins can create conversations with superadmins
    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only admins can create conversations with superadmins" } },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { subject, message, priority, superadminId } = createConversationSchema.parse(body)

    // Get admin profile
    const admin = await prisma.admin.findUnique({ 
      where: { userId: user.userId }, 
      select: { id: true, name: true } 
    })
    
    if (!admin) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Admin profile not found" } },
        { status: 403 }
      )
    }

    // Find available superadmin - use selected superadmin if provided, otherwise get any active superadmin
    let assignedSuperadmin;
    
    if (superadminId) {
      // Verify the selected superadmin exists and is active
      assignedSuperadmin = await prisma.admin.findFirst({
        where: {
          id: superadminId,
          user: {
            isActive: true,
            role: "SUPERADMIN"
          }
        },
        select: { id: true, name: true }
      });
      
      if (!assignedSuperadmin) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "Selected superadmin is not available" } },
          { status: 404 }
        )
      }
    } else {
      // Fallback to any available superadmin
      assignedSuperadmin = await prisma.admin.findFirst({
        where: {
          user: {
            isActive: true,
            role: "SUPERADMIN"
          }
        },
        select: { id: true, name: true }
      })
      
      if (!assignedSuperadmin) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "No superadmin available to handle your request" } },
          { status: 404 }
        )
      }
    }

    // Prevent duplicate active conversation with the same superadmin
    const duplicateWithSameSuperadmin = await prisma.adminSuperadminConversation.findFirst({
      where: {
        adminId: admin.id,
        superadminId: assignedSuperadmin.id,
        isActive: true
      }
    })

    if (duplicateWithSameSuperadmin) {
      return NextResponse.json(
        { success: false, error: { code: "CONFLICT", message: "You already have an active conversation with this superadmin" } },
        { status: 409 }
      )
    }

    // Create the conversation
    const conversation = await prisma.adminSuperadminConversation.create({
      data: {
        subject,
        adminId: admin.id,
        superadminId: assignedSuperadmin.id,
        priority: priority ? (priority === "LOW" ? 1 : priority === "NORMAL" ? 2 : priority === "HIGH" ? 3 : 4) : 2,
        status: "OPEN",
        isActive: true,
        lastMessageText: message,
        lastMessageAt: new Date()
      },
      include: {
        admin: {
          select: {
            id: true,
            name: true,
            user: {
              select: { email: true }
            }
          }
        },
        superadmin: {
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
    const firstMessage = await prisma.adminSuperadminMessage.create({
      data: {
        text: message,
        conversationId: conversation.id,
        senderId: user.userId,
        status: "SENT",
        isSystem: false
      }
    })

    // Trigger real-time update for superadmin dashboard
    try {
      await pusher.trigger(`superadmin-helpdesk`, "new-admin-conversation", {
        conversation: {
          ...conversation,
          messages: [firstMessage]
        }
      })
    } catch (e) {
      console.warn("pusher trigger failed: superadmin-helpdesk new-admin-conversation", e)
    }

    // Also trigger for the specific conversation channel
    try {
      await pusher.trigger(`admin-superadmin-conversation-${conversation.id}`, "new-message", {
        id: firstMessage.id,
        text: firstMessage.text,
        senderId: firstMessage.senderId,
        senderRole: user.role,
        senderName: admin.name,
        status: firstMessage.status,
        deliveredAt: firstMessage.deliveredAt,
        seenAt: firstMessage.seenAt,
        isSystem: firstMessage.isSystem,
        createdAt: firstMessage.createdAt,
        updatedAt: firstMessage.updatedAt
      })
    } catch (e) {
      console.warn("pusher trigger failed: admin-superadmin-conversation new-message", e)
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
    
    console.error("Error creating admin-superadmin conversation:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to create conversation" } },
      { status: 500 }
    )
  }
}