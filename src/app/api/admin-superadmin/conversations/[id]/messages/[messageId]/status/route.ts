import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"
import { pusher } from "@/lib/pusher"

const updateStatusSchema = z.object({
  status: z.enum(["SEEN", "DELIVERED", "SENT"]) // we will accept but only allow SEEN from receiver
})

export async function PATCH(request: NextRequest, { params }: { params: { id: string; messageId: string } }) {
  try {
    const user = await verifyToken(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Invalid token" } },
        { status: 401 }
      )
    }

    const conversationId = params.id
    const messageId = params.messageId

    // Verify conversation exists
    const conversation = await prisma.adminSuperadminConversation.findUnique({
      where: { id: conversationId },
      select: { adminId: true, superadminId: true, isActive: true }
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

    // Get admin profile for the user (admins table used for both roles)
    const requesterAdmin = await prisma.admin.findUnique({ where: { userId: user.userId }, select: { id: true } })
    if (!requesterAdmin) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Admin profile not found" } },
        { status: 403 }
      )
    }

    // Verify requester participates in this conversation
    if (requesterAdmin.id !== conversation.adminId && requesterAdmin.id !== conversation.superadminId) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { status } = updateStatusSchema.parse(body)

    // Only allow marking SEEN by the receiver of the message
    const message = await prisma.adminSuperadminMessage.findUnique({
      where: { id: messageId },
      select: { id: true, conversationId: true, sender: { select: { role: true } }, status: true }
    })
    if (!message || message.conversationId !== conversationId) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Message not found" } },
        { status: 404 }
      )
    }

    const requesterRole = user.role // "ADMIN" or "SUPERADMIN"
    const senderRole = message.sender?.role
    const isReceiver = (requesterRole === "ADMIN" && senderRole === "SUPERADMIN") || (requesterRole === "SUPERADMIN" && senderRole === "ADMIN")
    if (!isReceiver) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only the receiver can update message status" } },
        { status: 403 }
      )
    }

    // Apply status update (focus on SEEN)
    const next = status === "SEEN" ? { status: "SEEN" as const, seenAt: new Date() } : status === "DELIVERED" ? { status: "DELIVERED" as const, deliveredAt: new Date() } : { status: "SENT" as const }
    const updated = await prisma.adminSuperadminMessage.update({ where: { id: messageId }, data: next })

    // Push realtime status update
    try {
      await pusher.trigger(`admin-superadmin-conversation-${conversationId}`, "message-status-update", {
        messageId: updated.id,
        status: updated.status,
        deliveredAt: updated.deliveredAt,
        seenAt: updated.seenAt,
      })
    } catch (e) {
      console.warn("pusher trigger failed: admin-superadmin message-status-update", e)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid input", details: error.errors } },
        { status: 400 }
      )
    }
    console.error("Error updating admin-superadmin message status:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to update message status" } },
      { status: 500 }
    )
  }
}