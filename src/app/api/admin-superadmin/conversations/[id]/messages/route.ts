import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"
import { pusher } from "@/lib/pusher"

const sendMessageSchema = z.object({
  message: z.string().min(1).max(2000),
})

export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const user = await verifyToken(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Invalid token" } },
        { status: 401 }
      )
    }

    // Verify user has access to this conversation
    const conversation = await prisma.adminSuperadminConversation.findUnique({
      where: { id: params.id },
      select: { adminId: true, superadminId: true }
    })

    if (!conversation) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Conversation not found" } },
        { status: 404 }
      )
    }

    // Get admin profile for the user
    let admin = await prisma.admin.findUnique({ 
      where: { userId: user.userId }, 
      select: { id: true } 
    })

    if (!admin) {
      if (user.role === "SUPERADMIN") {
        const requester = await prisma.user.findUnique({
          where: { id: user.userId },
          select: { email: true }
        })
        const created = await prisma.admin.create({
          data: { userId: user.userId, name: requester?.email || "Superadmin" },
          select: { id: true }
        })
        admin = created
      } else {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Admin profile not found" } },
          { status: 403 }
        )
      }
    }

    // Check if user is part of this conversation
    if (admin.id !== conversation.adminId && admin.id !== conversation.superadminId) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
        { status: 403 }
      )
    }

    // If admin/superadmin opens the conversation, mark all unread messages from the other party as delivered
    let deliveredCount = 0
    if (user.role === "ADMIN" || user.role === "SUPERADMIN") {
      const otherRole = admin.id === conversation.adminId ? "SUPERADMIN" : "ADMIN"

      const toDeliver = await prisma.adminSuperadminMessage.findMany({
        where: {
          conversationId: params.id,
          status: { in: ["SENT", "DELIVERED"] },
          sender: { role: otherRole }
        },
        select: { id: true }
      })
      if (toDeliver.length > 0) {
        const result = await prisma.adminSuperadminMessage.updateMany({
          where: { id: { in: toDeliver.map(m => m.id) } },
          data: { status: "DELIVERED", deliveredAt: new Date() }
        })
        deliveredCount = result.count
      }
    }

    // Trigger real-time update if any messages were marked as delivered
    if (deliveredCount > 0) {
      try {
        await pusher.trigger(`admin-superadmin-conversation-${params.id}`, "messages-delivered", {
          userId: user.id,
          userRole: user.role,
          deliveredAt: new Date(),
          count: deliveredCount
        })
      } catch (e) {
        console.warn("pusher trigger failed: admin-superadmin messages-delivered", e)
      }
    }

    const messages = await prisma.adminSuperadminMessage.findMany({
      where: { conversationId: params.id },
      orderBy: { createdAt: "asc" },
      include: {
        sender: {
          select: {
            id: true,
            role: true
          }
        }
      }
    })

    // Get sender names based on role
    const messagesWithNames = await Promise.all(messages.map(async (m) => {
      let senderName = "Unknown"
      if (m.sender) {
        if (m.sender.role === "ADMIN" || m.sender.role === "SUPERADMIN") {
          const admin = await prisma.admin.findUnique({
            where: { userId: m.senderId },
            select: { name: true }
          })
          senderName = admin?.name || "Unknown"
        }
      }

      return {
        id: m.id,
        text: m.text,
        senderId: m.senderId,
        senderRole: m.sender?.role || "ADMIN",
        senderName: senderName,
        status: m.status,
        deliveredAt: m.deliveredAt,
        seenAt: m.seenAt,
        isSystem: m.isSystem,
        createdAt: m.createdAt,
        updatedAt: m.updatedAt
      }
    }))

    return NextResponse.json({
      success: true,
      data: { messages: messagesWithNames }
    })

  } catch (error) {
    console.error("Error fetching admin-superadmin messages:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to fetch messages" } },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const user = await verifyToken(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Invalid token" } },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { message } = sendMessageSchema.parse(body)

    // Verify conversation exists and user has access
    const conversation = await prisma.adminSuperadminConversation.findUnique({
      where: { id: params.id },
      select: { 
        adminId: true, 
        superadminId: true,
        isActive: true
      }
    })

    if (!conversation) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Conversation not found" } },
        { status: 404 }
      )
    }

    if (!conversation.isActive) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Conversation is closed" } },
        { status: 403 }
      )
    }

    // Get admin profile for the user
    let admin = await prisma.admin.findUnique({ 
      where: { userId: user.userId }, 
      select: { id: true, name: true } 
    })

    if (!admin) {
      if (user.role === "SUPERADMIN") {
        const requester = await prisma.user.findUnique({
          where: { id: user.userId },
          select: { email: true }
        })
        const created = await prisma.admin.create({
          data: { userId: user.userId, name: requester?.email || "Superadmin" },
          select: { id: true, name: true }
        })
        admin = created
      } else {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Admin profile not found" } },
          { status: 403 }
        )
      }
    }

    // Check if user is part of this conversation
    if (admin.id !== conversation.adminId && admin.id !== conversation.superadminId) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
        { status: 403 }
      )
    }

    // Create the message
    const newMessage = await prisma.adminSuperadminMessage.create({
      data: {
        conversationId: params.id,
        text: message,
        senderId: user.userId,
        status: "SENT",
        isSystem: false
      },
      include: {
        sender: {
          select: {
            id: true,
            role: true
          }
        }
      }
    })

    // Get sender name
    let senderName = "Unknown"
    if (newMessage.sender) {
      const adminSender = await prisma.admin.findUnique({
        where: { userId: newMessage.senderId },
        select: { name: true }
      })
      senderName = adminSender?.name || "Unknown"
    }

    // Trigger real-time update via Pusher
    try {
      await pusher.trigger(`admin-superadmin-conversation-${params.id}`, "new-message", {
        id: newMessage.id,
        text: newMessage.text,
        senderId: newMessage.senderId,
        senderRole: newMessage.sender?.role || "ADMIN",
        senderName: senderName,
        status: newMessage.status,
        deliveredAt: newMessage.deliveredAt,
        seenAt: newMessage.seenAt,
        isSystem: newMessage.isSystem,
        createdAt: newMessage.createdAt,
        updatedAt: newMessage.updatedAt
      })
    } catch (e) {
      console.warn("pusher trigger failed: admin-superadmin new-message", e)
    }

    // Update conversation timestamp and last message
    await prisma.adminSuperadminConversation.update({
      where: { id: params.id },
      data: { 
        updatedAt: new Date(),
        lastMessageAt: new Date(),
        lastMessageText: message
      }
    })

    const mappedMessage = {
      id: newMessage.id,
      text: newMessage.text,
      senderId: newMessage.senderId,
      senderRole: newMessage.sender?.role || "ADMIN",
      senderName: senderName,
      status: newMessage.status,
      deliveredAt: newMessage.deliveredAt,
      seenAt: newMessage.seenAt,
      isSystem: newMessage.isSystem,
      createdAt: newMessage.createdAt,
      updatedAt: newMessage.updatedAt
    }

    return NextResponse.json({
      success: true,
      data: { message: mappedMessage }
    })

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid input", details: error.errors } },
        { status: 400 }
      )
    }
    
    console.error("Error sending message:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to send message" } },
      { status: 500 }
    )
  }
}
