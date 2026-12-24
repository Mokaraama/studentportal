import { NextResponse } from "next/server"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { DegreeType, Role } from "@prisma/client"
import type { Prisma } from "@prisma/client"

interface PaymentMetadata {
  provider?: string
}

type QueryParams = {
  degree?: string
  faculty?: string
  semester?: string
  status?: string
  search?: string
  page?: string
  pageSize?: string
}

function parseQuery(searchParams: URLSearchParams) {
  const params: QueryParams = {
    degree: searchParams.get("degree") || undefined,
    faculty: searchParams.get("faculty") || undefined,
    semester: searchParams.get("semester") || undefined,
    status: searchParams.get("status") || undefined,
    search: searchParams.get("search") || undefined,
    page: searchParams.get("page") || undefined,
    pageSize: searchParams.get("pageSize") || undefined,
  }
  return params
}

export const GET = withAuth(async (req: AuthenticatedRequest) => {
  try {
    const { searchParams } = new URL(req.url)
    const q = parseQuery(searchParams)

    const page = Math.max(1, Number(q.page || 1))
    const pageSize = Math.min(100, Math.max(1, Number(q.pageSize || 20)))

    let allowedFacultyId: string | undefined
    if (req.user.role === "ADMIN") {
      const admin = await prisma.admin.findUnique({
        where: { userId: req.user.userId },
        select: { facultyId: true, section: true },
      })
      if (!admin || admin.section?.toLowerCase() !== "finance") {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Only Finance admins can access payments" } },
          { status: 403 },
        )
      }
      // Finance admins can view across all faculties; do not restrict by faculty.
      // If you want to restrict non-finance admins, they are already blocked above.
      allowedFacultyId = undefined
    }

    const whereStudent: Prisma.StudentWhereInput = {}

    if (q.degree) {
      const d = q.degree.toUpperCase()
      if (d === "BACHELOR" || d === "MASTER") whereStudent.degreeType = d as DegreeType
    }

    if (q.faculty) {
      whereStudent.facultyId = q.faculty
    }

    if (allowedFacultyId) whereStudent.facultyId = allowedFacultyId

    if (q.semester) {
      const s = Number(q.semester)
      if (!Number.isNaN(s) && s > 0) whereStudent.currentSemester = s
    }

    if (q.search) {
      const term = q.search.trim()
      whereStudent.OR = [
        { studentCode: { contains: term, mode: "insensitive" } },
        { name: { contains: term, mode: "insensitive" } },
        { user: { is: { phone: { contains: term } } } },
      ]
    }

    const students = await prisma.student.findMany({
      where: whereStudent,
      select: {
        studentCode: true,
        name: true,
        faculty: { select: { displayName: true } },
        department: { select: { name: true } },
        currentSemester: true,
        degreeType: true,
      },
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { studentCode: "asc" },
    })

    const codes = students.map((s) => s.studentCode)

    const wherePayment: Prisma.PaymentWhereInput = { studentCode: { in: codes } }
    if (q.status) {
      const st = q.status.toLowerCase()
      if (st === "paid" || st === "success") wherePayment.status = "success"
      else if (st === "pending") wherePayment.status = "pending"
      else if (st === "failed" || st === "feiled") wherePayment.status = "failed"
    }

    const payments = await prisma.payment.findMany({
      where: wherePayment,
      orderBy: { date: "desc" },
    })

    const latestByCode = new Map<string, typeof payments[number]>()
    for (const p of payments) {
      if (!latestByCode.has(p.studentCode)) latestByCode.set(p.studentCode, p)
    }

    const rows = students.map((s) => {
      const p = latestByCode.get(s.studentCode)
      const meta = (p?.metadata as PaymentMetadata | null) || null
      return {
        studentCode: s.studentCode,
        name: s.name,
        faculty: s.faculty?.displayName || null,
        department: s.department?.name || null,
        semester: s.currentSemester,
        degreeType: s.degreeType,
        paymentStatus: p?.status || null,
        paymentMethod: meta?.provider ? (meta.provider || null) : (p?.method || null),
        amount: p?.amount || 0,
        balance: p?.balance ?? null,
        lastPaidAt: p?.date || null,
        paymentId: p?.id || null,
      }
    })

    const summary = {
      totalAmount: payments.reduce((acc, p) => acc + (p.amount || 0), 0),
      pendingCount: payments.filter((p) => p.status === "pending").length,
      successCount: payments.filter((p) => p.status === "success").length,
      failedCount: payments.filter((p) => p.status === "failed").length,
    }

    return NextResponse.json({ success: true, data: { page, pageSize, rows, summary } })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch payments" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] as Role[] })
