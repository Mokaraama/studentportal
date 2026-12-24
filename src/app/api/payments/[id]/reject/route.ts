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
        { success: false, error: { code: "INVALID_STATE", message: "Only pending payments can be rejected" } },
        { status: 400 },
      )
    }

    if (req.user.role === "ADMIN") {
      const admin = await prisma.admin.findUnique({ where: { userId: req.user.userId }, select: { section: true } })
      if (!admin || admin.section?.toLowerCase() !== "finance") {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Only Finance admins can reject payments" } },
          { status: 403 },
        )
      }
    }

    const updated = await prisma.payment.update({
      where: { id },
      data: { status: "failed", verifiedByAdminId: req.user.userId },
    })

    await prisma.auditLog.create({
      data: {
        userId: req.user.userId,
        action: "REJECT_PAYMENT",
        targetType: "PAYMENT",
        targetId: id,
        changes: { before: { status: payment.status }, after: { status: "failed" }, note: body.note || null },
      },
    })

    return NextResponse.json({ success: true, data: updated })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to reject payment" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] as Role[] })

