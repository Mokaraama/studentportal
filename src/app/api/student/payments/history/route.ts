import { NextResponse } from "next/server"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { Role } from "@prisma/client"

type Query = { page?: string; pageSize?: string }

export const GET = withAuth(async (req: AuthenticatedRequest) => {
  try {
    const { searchParams } = new URL(req.url)
    const q: Query = { page: searchParams.get("page") || undefined, pageSize: searchParams.get("pageSize") || undefined }
    const page = Math.max(1, Number(q.page || 1))
    const pageSize = Math.min(100, Math.max(1, Number(q.pageSize || 20)))

    const code = req.user.studentCode
    if (!code) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only students can access their payment history" } },
        { status: 403 },
      )
    }

    const [student, totalCount] = await Promise.all([
      prisma.student.findUnique({
        where: { studentCode: code },
        select: { studentCode: true, name: true, faculty: true, degreeType: true, currentSemester: true },
      }),
      prisma.studentTransaction.count({ where: { studentCode: code } }),
    ])

    if (!student) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Student not found" } },
        { status: 404 },
      )
    }

    const txns = await prisma.studentTransaction.findMany({
      where: { studentCode: code },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        amount: true,
        balance: true,
        status: true,
        semester: true,
        createdAt: true,
        methodDisplayName: true,
      },
    })

    const bal = await prisma.studentBalance.findUnique({ where: { studentCode: code }, select: { balance: true } })
    const currentBalance = bal?.balance ?? 0

    const summary = {
      totalAmount: txns.reduce((acc, t) => acc + (t.amount || 0), 0),
      lastPaidAt: txns[0]?.createdAt || null,
      lastStatus: txns[0]?.status || null,
    }

    return NextResponse.json({
      success: true,
      data: {
        student,
        currentBalance,
        payments: txns.map(t => ({
          id: t.id,
          amount: t.amount,
          balance: t.balance,
          currency: "usd",
          method: t.methodDisplayName || "balance",
          status: t.status === "APPROVED" ? "success" : t.status === "PENDING" ? "pending" : "failed",
          date: t.createdAt as unknown as string,
          metadata: { semester: t.semester },
        })),
        summary,
        page,
        pageSize,
        totalCount,
      },
    })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch transaction history" } },
      { status: 500 },
    )
  }
}, { roles: ["STUDENT"] as Role[] })
