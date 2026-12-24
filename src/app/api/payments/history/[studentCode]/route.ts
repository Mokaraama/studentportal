import { NextResponse } from "next/server"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { Role } from "@prisma/client"

export const GET = withAuth(async (req: AuthenticatedRequest, { params }: { params: { studentCode: string } }) => {
  try {
    const code = decodeURIComponent(params.studentCode)

    const student = await prisma.student.findUnique({
      where: { studentCode: code },
      select: { studentCode: true, name: true, facultyId: true, degreeType: true, currentSemester: true },
    })
    if (!student) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Student not found" } },
        { status: 404 },
      )
    }

    if (req.user.role === "ADMIN") {
      const admin = await prisma.admin.findUnique({ where: { userId: req.user.userId }, select: { section: true } })
      if (!admin || admin.section?.toLowerCase() !== "finance") {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Only Finance admins can view payment history" } },
          { status: 403 },
        )
      }
    }

    const payments = await prisma.payment.findMany({
      where: { studentCode: code },
      orderBy: { date: "desc" },
    })

    const allSuccess = await prisma.payment.findMany({
      where: { studentCode: code, status: "success" },
      select: { amount: true },
    })
    const TEST_BALANCE_USD = 500
    const currentBalance = Math.max(0, TEST_BALANCE_USD - allSuccess.reduce((acc, p) => acc + (p.amount || 0), 0))

    const summary = {
      totalAmount: payments.reduce((acc, p) => acc + (p.amount || 0), 0),
      lastPaidAt: payments[0]?.date || null,
      lastStatus: payments[0]?.status || null,
    }

    return NextResponse.json({ success: true, data: { student, payments: payments.map(p => ({ ...p, balance: p.status === "success" ? currentBalance : null })), summary } })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch transaction history" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] as Role[] })
