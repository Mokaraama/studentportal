import { NextResponse, type NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { z } from "zod"
import { NotificationType } from "@prisma/client"

const requestSchema = z.object({
  studentCode: z.string().min(1),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  adminEmail: z.string().email().optional(),
  adminId: z.string().optional(),
  message: z.string().optional(),
  desiredPassword: z.string().min(6).max(100).optional(),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const data = requestSchema.parse(body)

    if (!data.phone && !data.email) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "Provide phone or email for verification" } },
        { status: 400 },
      )
    }

    // Find student and user by studentCode
    const student = await prisma.student.findUnique({
      where: { studentCode: data.studentCode },
      include: { user: true },
    })

    if (!student || !student.user) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Student not found" } },
        { status: 404 },
      )
    }

    // Verify identity by phone/email
    if (data.phone && student.user.phone && data.phone !== student.user.phone) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Verification failed (phone mismatch)" } },
        { status: 403 },
      )
    }
    if (data.email && student.user.email && data.email.toLowerCase() !== student.user.email.toLowerCase()) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Verification failed (email mismatch)" } },
        { status: 403 },
      )
    }

    // Resolve admin selection
    let assignedAdminId: string | undefined
    if (data.adminId) {
      const admin = await prisma.admin.findUnique({ where: { id: data.adminId } })
      if (!admin) {
        return NextResponse.json(
          { success: false, error: { code: "BAD_REQUEST", message: `Selected admin not found` } },
          { status: 400 },
        )
      }
      assignedAdminId = admin.id
    } else if (data.adminEmail) {
      const adminUser = await prisma.user.findUnique({ where: { email: data.adminEmail } })
      if (!adminUser) {
        return NextResponse.json(
          { success: false, error: { code: "BAD_REQUEST", message: `Admin with email ${data.adminEmail} not found` } },
          { status: 400 },
        )
      }
      const admin = await prisma.admin.findUnique({ where: { userId: adminUser.id } })
      if (!admin) {
        return NextResponse.json(
          { success: false, error: { code: "BAD_REQUEST", message: `No admin profile found for ${data.adminEmail}` } },
          { status: 400 },
        )
      }
      assignedAdminId = admin.id
    }

    const requested = data.desiredPassword ? `\nDesired password (student-provided): ${data.desiredPassword}` : ""
    const initialText = (data.message?.trim() || "I forgot my password. Please reset my account password.") + requested

    // Create conversation and initial message attributed to the student user
    const conversation = await prisma.helpdeskConversation.create({
      data: {
        studentCode: student.studentCode,
        subject: `Password reset request (${student.studentCode})`,
        status: "OPEN",
        departmentType: "IT", // Password reset is IT-related
        requestType: "TECHNICAL_SUPPORT", // Password issues are technical support
        priority: 2, // Normal priority
        isActive: true,
        lastMessageText: initialText,
        ...(assignedAdminId ? { assignedAdminId } : {}),
        messages: {
          create: {
            text: initialText,
            senderId: student.userId,
          },
        },
      },
    })

    // Notify selected admin via AdminNotification so they don't miss the request
    if (assignedAdminId) {
      const superadminUser = await prisma.user.findFirst({ where: { role: "SUPERADMIN" }, select: { id: true } })
      const title = `Password reset request (${student.studentCode})`
      await prisma.adminNotification.create({
        data: {
          recipientAdminId: assignedAdminId,
          createdByUserId: superadminUser?.id ?? undefined,
          type: NotificationType.GENERAL,
          title,
          message: initialText,
          data: {
            conversationId: conversation.id,
            studentCode: student.studentCode,
          },
        },
      })
    }

    return NextResponse.json({ success: true, data: { conversationId: conversation.id } })
  } catch (error) {
    console.error("Public forgot-password error:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}
