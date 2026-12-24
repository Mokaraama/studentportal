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
    const conversation = await prisma.helpdeskConversation.findUnique({
      where: { id: params.id },
      select: { studentCode: true, assignedAdminId: true }
    })

    if (!conversation) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Conversation not found" } },
        { status: 404 }
      )
    }

    if (user.role === "STUDENT") {
      // Resolve student using token data for reliability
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
      if (!student || student.studentCode !== conversation.studentCode) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
          { status: 403 }
        )
      }
    }

    // If admin/superadmin opens the conversation, ensure they are the assigned admin
    if (user.role === "ADMIN" || user.role === "SUPERADMIN") {
      const admin = await prisma.admin.findUnique({ where: { userId: user.userId }, select: { id: true } })
      if (!admin || conversation.assignedAdminId !== admin.id) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "You are not assigned to this conversation" } },
          { status: 403 }
        )
      }
    }

    // If admin/superadmin opens the conversation, mark all unread student messages as delivered
    let deliveredCount = 0
    if (user.role === "ADMIN" || user.role === "SUPERADMIN") {
      const toDeliver = await prisma.helpdeskMessage.findMany({
        where: {
          conversationId: params.id,
          status: { in: ["SENT", "DELIVERED"] },
          sender: { role: "STUDENT" }
        },
        select: { id: true }
      })
      if (toDeliver.length > 0) {
        const result = await prisma.helpdeskMessage.updateMany({
          where: { id: { in: toDeliver.map(m => m.id) } },
          data: { status: "DELIVERED", deliveredAt: new Date() }
        })
        deliveredCount = result.count
      }
    }

    // If student opens the conversation, mark all unread admin messages as delivered
    if (user.role === "STUDENT") {
      const toDeliver = await prisma.helpdeskMessage.findMany({
        where: {
          conversationId: params.id,
          status: { in: ["SENT", "DELIVERED"] },
          sender: { role: "ADMIN" }
        },
        select: { id: true }
      })
      if (toDeliver.length > 0) {
        const result = await prisma.helpdeskMessage.updateMany({
          where: { id: { in: toDeliver.map(m => m.id) } },
          data: { status: "DELIVERED", deliveredAt: new Date() }
        })
        deliveredCount = result.count
      }
    }

    // Trigger real-time update if any messages were marked as delivered
    if (deliveredCount > 0) {
      try {
        await pusher.trigger(`conversation-${params.id}`, "messages-delivered", {
          userId: user.id,
          userRole: user.role,
          deliveredAt: new Date(),
          count: deliveredCount
        })
      } catch (e) {
        console.warn("pusher trigger failed: messages-delivered", e)
      }
    }

    const messages = await prisma.helpdeskMessage.findMany({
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
        if (m.sender.role === "STUDENT") {
          // senderId is User.id; find student by userId
          const student = await prisma.student.findUnique({
            where: { userId: m.senderId },
            select: { name: true }
          })
          senderName = student?.name || "Unknown"
        } else if (m.sender.role === "ADMIN") {
          const admin = await prisma.admin.findUnique({
            where: { userId: m.senderId },
            select: { name: true }
          })
          senderName = admin?.name || "Unknown"
        } else if (m.sender.role === "SUPERADMIN") {
          // For superadmin, we don't have a separate profile, so use a default name
          senderName = "Super Admin"
        }
      }

      return {
        id: m.id,
        text: m.text,
        senderId: m.senderId,
        senderRole: m.sender?.role || "STUDENT",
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
    console.error("Error fetching messages:", error)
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
    const conversation = await prisma.helpdeskConversation.findUnique({
      where: { id: params.id },
      select: { 
        studentCode: true, 
        assignedAdminId: true,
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

    // Verify user has access to this conversation
    if (user.role === "STUDENT") {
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
      if (!student || student.studentCode !== conversation.studentCode) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
          { status: 403 }
        )
      }
    }

    // Admins and superadmins can only reply if they are assigned to this conversation
    if (user.role === "ADMIN" || user.role === "SUPERADMIN") {
      const admin = await prisma.admin.findUnique({ where: { userId: user.userId }, select: { id: true } })
      if (!admin || conversation.assignedAdminId !== admin.id) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "You are not assigned to this conversation" } },
          { status: 403 }
        )
      }
    }

    // Create the message
    const newMessage = await prisma.helpdeskMessage.create({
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

    // Get sender name based on role
    let senderName = "Unknown"
    if (newMessage.sender) {
      if (newMessage.sender.role === "STUDENT") {
        const student = await prisma.student.findUnique({
          where: { userId: newMessage.senderId },
          select: { name: true }
        })
        senderName = student?.name || "Unknown"
      } else if (newMessage.sender.role === "ADMIN") {
        const admin = await prisma.admin.findUnique({
          where: { userId: newMessage.senderId },
          select: { name: true }
        })
        senderName = admin?.name || "Unknown"
      } else if (newMessage.sender.role === "SUPERADMIN") {
        // For superadmin, we don't have a separate profile, so use a default name
        senderName = "Super Admin"
      }
    }

    // Trigger real-time update via Pusher (non-blocking)
    try {
      await pusher.trigger(`conversation-${params.id}`, "new-message", {
        id: newMessage.id,
        text: newMessage.text,
        senderId: newMessage.senderId,
        senderRole: newMessage.sender?.role || "STUDENT",
        senderName: senderName,
        status: newMessage.status,
        deliveredAt: newMessage.deliveredAt,
        seenAt: newMessage.seenAt,
        isSystem: newMessage.isSystem,
        createdAt: newMessage.createdAt,
        updatedAt: newMessage.updatedAt
      })
    } catch (e) {
      console.warn("pusher trigger failed: new-message", e)
    }

    // Update conversation timestamp and last message
    await prisma.helpdeskConversation.update({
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
      senderRole: newMessage.sender?.role || "STUDENT",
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
