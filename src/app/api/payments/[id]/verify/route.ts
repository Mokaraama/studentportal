import { NextResponse } from "next/server"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { Role } from "@prisma/client"

export const PATCH = withAuth(async (req: AuthenticatedRequest, { params }: { params: { id: string } }) => {
  try {
    const id = params.id
    const body = await req.json().catch(() => ({})) as { note?: string }

    const payment = await prisma.payment.findUnique({ where: { id } })
    if (!payment) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Payment not found" } },
        { status: 404 },
      )
    }

    if (payment.status !== "pending") {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATE", message: "Only pending payments can be verified" } },
        { status: 400 },
      )
    }

    if (req.user.role === "ADMIN") {
      const admin = await prisma.admin.findUnique({ where: { userId: req.user.userId }, select: { section: true } })
      if (!admin || admin.section?.toLowerCase() !== "finance") {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Only Finance admins can approve payments" } },
          { status: 403 },
        )
      }
      // Finance admins can approve regardless of student faculty
    }

    const md = (payment.metadata as { semester?: number } | null) || null
    const semester = md?.semester
    const existingSuccess = await prisma.payment.findMany({
      where: { studentCode: payment.studentCode, status: "success" }
    })
    const TEST_BALANCE_USD = 500
    const paidForSemester = existingSuccess.reduce((sum, p) => {
      const m = (p.metadata as { semester?: number } | null) || null
      return m?.semester === semester ? sum + (p.amount || 0) : sum
    }, 0)
    const remainingAfter = Math.max(0, TEST_BALANCE_USD - (paidForSemester + (payment.amount || 0)))

    const updated = await prisma.payment.update({
      where: { id },
      data: {
        status: "success",
        verifiedByAdminId: req.user.userId,
        balance: remainingAfter,
      },
    })

    await prisma.auditLog.create({
      data: {
        userId: req.user.userId,
        action: "VERIFY_PAYMENT",
        targetType: "PAYMENT",
        targetId: id,
        changes: { before: { status: payment.status }, after: { status: "success" }, note: body.note || null },
      },
    })

    const sem = semester
    const student = await prisma.student.findUnique({ where: { studentCode: updated.studentCode } })
    if (student) {
      await prisma.notification.create({
        data: {
          recipientStudentCode: student.studentCode,
          type: "FEE",
          title: "Payment Verified",
          message: `Your ${sem ? `semester ${sem} ` : ""}payment has been verified by admin.`,
          createdByAdminId: req.user.userId,
        },
      })
    }

    return NextResponse.json({ success: true, data: updated })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to verify payment" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] as Role[] })
