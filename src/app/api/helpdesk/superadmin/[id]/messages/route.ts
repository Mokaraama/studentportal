import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"
import { pusher } from "@/lib/pusher"

const sendMessageSchema = z.object({
  message: z.string().min(1).max(2000),
})

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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

    const conversationId = params.id

    // Verify conversation access
    const conversation = await prisma.helpdeskConversation.findUnique({
      where: { id: conversationId },
      include: {
        assignedAdmin: { select: { userId: true } }
      }
    })

    if (!conversation) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Conversation not found" } },
        { status: 404 }
      )
    }

    // Check access permissions
    const hasAccess =
      (user.role === "ADMIN" && conversation.assignedAdmin?.userId === user.userId) ||
      (user.role === "SUPERADMIN")

    if (!hasAccess) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
        { status: 403 }
      )
    }

    const messages = await prisma.helpdeskMessage.findMany({
      where: { conversationId },
      include: {
        sender: {
          select: {
            id: true,
            role: true,
            email: true,
            student: { select: { name: true } },
            admin: { select: { name: true } }
          }
        }
      },
      orderBy: { createdAt: 'asc' }
    })

    // Transform messages to match expected format
    const transformedMessages = messages.map(msg => {
      const senderName = 
        msg.sender.student?.name || 
        msg.sender.admin?.name || 
        msg.sender.email || 
        "Unknown"

      return {
        id: msg.id,
        text: msg.text,
        senderId: msg.senderId,
        senderRole: msg.sender.role,
        senderName: senderName,
        status: msg.status,
        deliveredAt: msg.deliveredAt,
        seenAt: msg.seenAt,
        isSystem: msg.isSystem,
        createdAt: msg.createdAt,
        updatedAt: msg.updatedAt
      }
    })

    return NextResponse.json({ success: true, messages: transformedMessages })

  } catch (error) {
    console.error("Error fetching superadmin messages:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to fetch messages" } },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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

    const conversationId = params.id
    const body = await request.json()
    const validatedData = sendMessageSchema.parse(body)

    const conversation = await prisma.helpdeskConversation.findUnique({
      where: { id: conversationId },
      include: {
        assignedAdmin: { 
          select: { 
            id: true, 
            userId: true, 
            name: true,
            user: { select: { email: true } }
          } 
        }
      }
    })

    if (!conversation || conversation.status !== "OPEN") {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Conversation not found or closed" } },
        { status: 404 }
      )
    }

    // Check access permissions
    const hasAccess = 
      (user.role === "ADMIN" && conversation.assignedAdmin?.userId === user.userId) ||
      (user.role === "SUPERADMIN")

    if (!hasAccess) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
        { status: 403 }
      )
    }

    // Create message - only use fields that exist in HelpdeskMessage schema
    const message = await prisma.helpdeskMessage.create({
      data: {
        conversationId,
        text: validatedData.message,
        senderId: user.userId,
        status: "SENT",
        isSystem: false
      },
      include: {
        sender: {
          select: {
            id: true,
            role: true,
            email: true,
            student: { select: { name: true } },
            admin: { select: { name: true } }
          }
        }
      }
    })

    // Update conversation
    await prisma.helpdeskConversation.update({
      where: { id: conversationId },
      data: {
        lastMessageAt: new Date(),
        lastMessageText: validatedData.message,
        updatedAt: new Date()
      }
    })

    // Get sender name
    const senderName = 
      message.sender.student?.name || 
      message.sender.admin?.name || 
      message.sender.email || 
      "Unknown"

    const transformedMessage = {
      id: message.id,
      text: message.text,
      senderId: message.senderId,
      senderRole: message.sender.role,
      senderName: senderName,
      status: message.status,
      deliveredAt: message.deliveredAt,
      seenAt: message.seenAt,
      isSystem: message.isSystem,
      createdAt: message.createdAt,
      updatedAt: message.updatedAt
    }

    try {
      await pusher.trigger(`helpdesk-superadmin-${conversationId}`, "new-message", transformedMessage)
      await pusher.trigger(`helpdesk-superadmin-${conversationId}`, "messages-delivered", {
        userId: user.userId,
        userRole: user.role,
        deliveredAt: new Date().toISOString(),
        count: 1
      })
    } catch {}

    return NextResponse.json({ success: true, message: transformedMessage })

  } catch (error) {
    console.error("Error sending superadmin message:", error)
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: error.errors[0].message } },
        { status: 400 }
      )
    }
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to send message" } },
      { status: 500 }
    )
  }
}
