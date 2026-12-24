import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"
import { pusher } from "@/lib/pusher"

const assignSchema = z.object({
  assignedTo: z.string().min(1, "assignedTo is required"),
})

export async function PUT(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const user = await verifyToken(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Invalid token" } },
        { status: 401 },
      )
    }

    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Unauthorized" } },
        { status: 403 },
      )
    }

    const body = await request.json()
    const { assignedTo } = assignSchema.parse(body)

    const conversation = await prisma.helpdeskConversation.findUnique({
      where: { id: params.id },
      include: {
        assignedAdmin: {
          select: {
            id: true,
            name: true,
            user: { select: { email: true } },
          },
        },
        student: {
          select: {
            name: true,
            studentCode: true,
            faculty: true,
            currentSemester: true,
          },
        },
      },
    })

    if (!conversation) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Conversation not found" } },
        { status: 404 },
      )
    }

    if (!conversation.isActive || conversation.status === "CLOSED") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Conversation is closed" } },
        { status: 403 },
      )
    }

    let requesterAdminId: string | null = null
    if (user.role === "ADMIN" || user.role === "SUPERADMIN") {
      const requesterAdmin = await prisma.admin.findUnique({
        where: { userId: user.userId },
        select: { id: true },
      })
      requesterAdminId = requesterAdmin?.id ?? null
    }

    if (user.role === "ADMIN") {
      if (!requesterAdminId || conversation.assignedAdmin?.id !== requesterAdminId) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "You are not assigned to this conversation" } },
          { status: 403 },
        )
      }
    }

    type AdminPick = { id: string; name: string | null; userId: string; user: { email: string | null } | null }
    let targetAdmin: AdminPick | null = null

    // Resolve target admin by id, email or name
    // Try direct admin id match
    targetAdmin = await prisma.admin.findUnique({
      where: { id: assignedTo },
      select: { id: true, name: true, userId: true, user: { select: { email: true } } },
    })

    if (!targetAdmin) {
      // Try by user email
      const userByEmail = await prisma.user.findUnique({
        where: { email: assignedTo },
        select: { id: true },
      })
      if (userByEmail) {
        targetAdmin = await prisma.admin.findUnique({
          where: { userId: userByEmail.id },
          select: { id: true, name: true, userId: true, user: { select: { email: true } } },
        })
      }
    }

    if (!targetAdmin) {
      // Try by admin display name
      targetAdmin = await prisma.admin.findFirst({
        where: { name: assignedTo },
        select: { id: true, name: true, userId: true, user: { select: { email: true } } },
      })
    }

    if (!targetAdmin) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Target admin not found" } },
        { status: 404 },
      )
    }

    if (conversation.assignedAdmin?.id === targetAdmin.id) {
      return NextResponse.json(
        { success: false, error: { code: "CONFLICT", message: "Conversation already assigned to this admin" } },
        { status: 409 },
      )
    }

    const updatedConversation = await prisma.helpdeskConversation.update({
      where: { id: params.id },
      data: {
        assignedAdminId: targetAdmin.id,
        updatedAt: new Date(),
        lastMessageAt: new Date(),
        lastMessageText:
          `Conversation reassigned to ${targetAdmin.name || targetAdmin.user?.email || "Admin"}`,
      },
      include: {
        assignedAdmin: {
          select: {
            id: true,
            name: true,
            user: { select: { email: true } },
          },
        },
        student: {
          select: {
            name: true,
            studentCode: true,
            faculty: true,
            currentSemester: true,
          },
        },
      },
    })

    const actorAdmin = requesterAdminId
      ? await prisma.admin.findUnique({
          where: { id: requesterAdminId },
          select: { name: true, user: { select: { email: true } } },
        })
      : null

    const systemText = `Assigned to ${targetAdmin.name || targetAdmin.user?.email || "Admin"} by ${
      actorAdmin?.name || actorAdmin?.user?.email || (user.email ?? "User")
    }`

    const systemMessage = await prisma.helpdeskMessage.create({
      data: {
        conversationId: params.id,
        text: systemText,
        senderId: user.userId,
        status: "SENT",
        isSystem: true,
      },
      include: {
        sender: { select: { id: true, role: true } },
      },
    })

    let senderName = actorAdmin?.name || actorAdmin?.user?.email || "Unknown"

    try {
      await pusher.trigger(`conversation-${params.id}`, "new-message", {
        id: systemMessage.id,
        text: systemMessage.text,
        senderId: systemMessage.senderId,
        senderRole: user.role,
        senderName,
        status: systemMessage.status,
        deliveredAt: systemMessage.deliveredAt,
        seenAt: systemMessage.seenAt,
        isSystem: systemMessage.isSystem,
        createdAt: systemMessage.createdAt,
        updatedAt: systemMessage.updatedAt,
      })
    } catch (e) {
      console.warn("pusher trigger failed: assignment new-message", e)
    }

    const mapped = {
      id: updatedConversation.id,
      subject: updatedConversation.subject,
      status: updatedConversation.status,
      departmentType: updatedConversation.departmentType,
      requestType: updatedConversation.requestType,
      priority: updatedConversation.priority,
      isActive: updatedConversation.isActive,
      lastMessageAt: updatedConversation.lastMessageAt,
      lastMessageText: updatedConversation.lastMessageText,
      student: updatedConversation.student,
      assignedAdmin: updatedConversation.assignedAdmin,
    }

    return NextResponse.json({ success: true, data: { conversation: mapped } })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid input", details: error.errors } },
        { status: 400 },
      )
    }
    console.error("Error assigning conversation:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to assign conversation" } },
      { status: 500 },
    )
  }
}
