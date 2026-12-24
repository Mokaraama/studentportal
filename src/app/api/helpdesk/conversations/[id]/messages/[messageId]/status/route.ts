import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"
import { pusher } from "@/lib/pusher"

const updateStatusSchema = z.object({
  status: z.enum(["DELIVERED", "SEEN"])
})

export async function PATCH(
  request: NextRequest, 
  { params }: { params: { id: string; messageId: string } }
) {
  try {
    const user = await verifyToken(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Invalid token" } },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { status } = updateStatusSchema.parse(body)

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

    // Admins can only update status if they are assigned to this conversation
    if (user.role === "ADMIN" && conversation.assignedAdminId !== user.id) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "You are not assigned to this conversation" } },
        { status: 403 }
      )
    }

    // Find the message
    const message = await prisma.helpdeskMessage.findUnique({
      where: { id: params.messageId },
      select: {
        id: true,
        status: true,
        senderId: true,
        sender: {
          select: {
            id: true,
            role: true
          }
        }
      }
    })

    if (!message) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Message not found" } },
        { status: 404 }
      )
    }

    // Students can only mark messages as seen (not delivered)
    if (user.role === "STUDENT" && status === "DELIVERED") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Students can only mark messages as seen" } },
        { status: 403 }
      )
    }

    // Users can only update status of messages sent by others
    if (message.senderId === user.id) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Cannot update status of your own messages" } },
        { status: 403 }
      )
    }

    // Update message status
    const updatedMessage = await prisma.helpdeskMessage.update({
      where: { id: params.messageId },
      data: {
        status,
        ...(status === "DELIVERED" && { deliveredAt: new Date() }),
        ...(status === "SEEN" && { seenAt: new Date() })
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

    // Trigger real-time update
    await pusher.trigger(`conversation-${params.id}`, "message-status-update", {
      messageId: updatedMessage.id,
      status: updatedMessage.status,
      deliveredAt: updatedMessage.deliveredAt,
      seenAt: updatedMessage.seenAt
    })

    // Get sender name based on role
    let senderName = "Unknown"
    if (updatedMessage.sender) {
      if (updatedMessage.sender.role === "STUDENT") {
        const student = await prisma.student.findUnique({
          where: { id: updatedMessage.senderId },
          select: { name: true }
        }) || await prisma.student.findUnique({
          where: { userId: updatedMessage.senderId },
          select: { name: true }
        })
        senderName = student?.name || "Unknown"
      } else if (updatedMessage.sender.role === "ADMIN") {
        const admin = await prisma.admin.findUnique({
          where: { userId: updatedMessage.senderId },
          select: { name: true }
        })
        senderName = admin?.name || "Unknown"
      }
    }

    const mappedMessage = {
      id: updatedMessage.id,
      text: updatedMessage.text,
      senderId: updatedMessage.senderId,
      senderRole: updatedMessage.sender?.role || "STUDENT",
      senderName: senderName,
      status: updatedMessage.status,
      deliveredAt: updatedMessage.deliveredAt,
      seenAt: updatedMessage.seenAt,
      isSystem: updatedMessage.isSystem,
      createdAt: updatedMessage.createdAt,
      updatedAt: updatedMessage.updatedAt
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
    
    console.error("Error updating message status:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to update message status" } },
      { status: 500 }
    )
  }
}