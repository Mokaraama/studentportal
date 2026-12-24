import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"
import { pusher } from "@/lib/pusher"

const createConversationSchema = z.object({
  subject: z.string().min(1).max(200),
  message: z.string().min(1).max(2000),
  priority: z
    .union([z.number().int().min(1).max(5), z.enum(["LOW", "NORMAL", "HIGH", "URGENT"])])
    .optional(),
  superadminId: z.string().optional(),
})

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

    if (user.role === "SUPERADMIN") {
      const superadminProfile = await prisma.admin.findUnique({
        where: { userId: user.userId },
        select: { id: true },
      })
      if (!superadminProfile) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Superadmin profile not found" } },
          { status: 403 }
        )
      }

      conversations = await prisma.adminSuperadminConversation.findMany({
        where: { superadminId: superadminProfile.id },
        include: {
          admin: {
            select: {
              id: true,
              name: true,
              userId: true,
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
                select: { id: true, role: true }
              }
            }
          }
        },
        orderBy: { updatedAt: 'desc' }
      })

    } else if (user.role === "ADMIN") {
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

      conversations = await prisma.adminSuperadminConversation.findMany({
        where: { adminId: admin.id },
        include: {
          admin: {
            select: {
              id: true,
              name: true,
              userId: true,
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
                select: { id: true, role: true }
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

    const transformedConversations = await Promise.all(
      conversations.map(async (conv) => {
        const oppositeRole = user.role === "SUPERADMIN" ? "ADMIN" : "SUPERADMIN"
        const unreadCount = await prisma.adminSuperadminMessage.count({
          where: {
            conversationId: conv.id,
            status: { in: ["SENT", "DELIVERED"] },
            sender: { role: oppositeRole },
          },
        })

        return {
          id: conv.id,
          subject: conv.subject,
          status: conv.status,
          priority: conv.priority,
          isActive: conv.isActive,
          lastMessageAt: conv.lastMessageAt || conv.updatedAt,
          lastMessageText: conv.lastMessageText || conv.messages[0]?.text || "No messages yet",
          admin: conv.admin,
          unreadCount,
        }
      })
    )

    return NextResponse.json({ success: true, conversations: transformedConversations })

  } catch (error) {
    console.error("Error fetching superadmin conversations:", error)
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
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only admins can create superadmin tickets" } },
        { status: 403 }
      )
    }

    const body = await request.json()
    const validatedData = createConversationSchema.parse(body)
    const priorityNumber = typeof validatedData.priority === 'number'
      ? validatedData.priority
      : validatedData.priority === 'LOW'
        ? 1
        : validatedData.priority === 'HIGH'
          ? 3
          : validatedData.priority === 'URGENT'
            ? 4
            : 2

    // Get admin profile
    const admin = await prisma.admin.findUnique({ 
      where: { userId: user.userId }, 
      select: { id: true, name: true } 
    })
    if (!admin) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Admin profile not found" } },
        { status: 404 }
      )
    }

    // For now, assign to first available superadmin
    // TODO: Implement load balancing or assignment logic
    let assignedSuperadmin = null as { id: string } | null
    if (validatedData.superadminId) {
      assignedSuperadmin = await prisma.admin.findFirst({
        where: {
          id: validatedData.superadminId,
          user: { role: "SUPERADMIN", isActive: true },
        },
        select: { id: true },
      })
      if (!assignedSuperadmin) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "Selected superadmin is not available" } },
          { status: 404 }
        )
      }
    } else {
      assignedSuperadmin = await prisma.admin.findFirst({
        where: { user: { role: "SUPERADMIN", isActive: true } },
        select: { id: true },
      })
      if (!assignedSuperadmin) {
        const saUser = await prisma.user.findFirst({
          where: { role: "SUPERADMIN", isActive: true },
          select: { id: true, email: true },
        })
        if (!saUser) {
          return NextResponse.json(
            { success: false, error: { code: "NOT_FOUND", message: "No superadmin available" } },
            { status: 404 }
          )
        }
        const existingAdmin = await prisma.admin.findUnique({
          where: { userId: saUser.id },
          select: { id: true },
        })
        if (existingAdmin) {
          assignedSuperadmin = existingAdmin
        } else {
          const createdAdmin = await prisma.admin.create({
            data: {
              userId: saUser.id,
              name: saUser.email || "Superadmin",
            },
            select: { id: true },
          })
          assignedSuperadmin = createdAdmin
        }
      }
    }
    

    const conversation = await prisma.adminSuperadminConversation.create({
      data: {
        subject: validatedData.subject,
        priority: priorityNumber,
        status: "OPEN",
        isActive: true,
        adminId: admin.id,
        superadminId: assignedSuperadmin.id,
        messages: {
          create: {
            text: validatedData.message,
            senderId: user.userId,
            status: "SENT",
            isSystem: false
          }
        }
      },
      include: {
        admin: {
          select: {
            id: true,
            name: true,
            userId: true,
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
          take: 1
        }
      }
    })

    await pusher.trigger("superadmin-helpdesk", "new-admin-conversation", {
      conversation: {
        ...conversation,
        messages: [conversation.messages[0] || { text: validatedData.message }]
      }
    })

    return NextResponse.json({ 
      success: true, 
      conversation: {
        id: conversation.id,
        subject: conversation.subject,
        status: conversation.status,
        priority: conversation.priority,
        isActive: conversation.isActive,
        lastMessageAt: conversation.updatedAt,
        lastMessageText: conversation.messages[0]?.text || validatedData.message,
        admin: conversation.admin,
        superadmin: conversation.superadmin
      }
    })

  } catch (error) {
    console.error("Error creating superadmin conversation:", error)
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: error.errors[0].message } },
        { status: 400 }
      )
    }
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to create conversation" } },
      { status: 500 }
    )
  }
}
