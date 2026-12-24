import { NextResponse } from "next/server"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { DegreeType, Role, PaymentStatus } from "@prisma/client"
import type { Prisma } from "@prisma/client"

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

    // Check if user is finance admin or superadmin
    if (req.user.role === "ADMIN") {
      const admin = await prisma.admin.findUnique({
        where: { userId: req.user.userId },
        select: { section: true },
      })
      if (!admin || admin.section?.toLowerCase() !== "finance") {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Only Finance admins can access payments" } },
          { status: 403 },
        )
      }
    }

    // Build student query
    const whereStudent: Prisma.StudentWhereInput = {}

    if (q.degree && q.degree !== "all") {
      const d = q.degree.toUpperCase()
      if (d === "BACHELOR" || d === "MASTER") whereStudent.degreeType = d as DegreeType
    }

    if (q.faculty) {
      whereStudent.facultyId = q.faculty
    }

    if (q.semester) {
      const s = Number(q.semester)
      if (!Number.isNaN(s) && s > 0) whereStudent.currentSemester = s
    }

    if (q.search) {
      const term = q.search.trim()
      whereStudent.OR = [
        { studentCode: { contains: term, mode: "insensitive" } },
        { name: { contains: term, mode: "insensitive" } },
      ]
    }

    // Get students with pagination
    const students = await prisma.student.findMany({
      where: whereStudent,
      select: {
        studentCode: true,
        name: true,
        faculty: { select: { id: true, displayName: true } },
        department: { select: { name: true } },
        currentSemester: true,
        degreeType: true,
      },
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { studentCode: "asc" },
    })

    const studentCodes = students.map((s) => s.studentCode)

    // Get transactions for these students
    const whereTransaction: Prisma.StudentTransactionWhereInput = { 
      studentCode: { in: studentCodes }
    }
    
    if (q.status) {
      const st = q.status.toLowerCase()
      if (st === "paid" || st === "approved") whereTransaction.status = PaymentStatus.APPROVED
      else if (st === "pending") whereTransaction.status = PaymentStatus.PENDING
      else if (st === "failed" || st === "rejected") whereTransaction.status = PaymentStatus.FAILED
    }

    const transactions = await prisma.studentTransaction.findMany({
      where: whereTransaction,
      select: {
        id: true,
        studentCode: true,
        semester: true,
        amount: true,
        balance: true,
        type: true,
        status: true,
        methodType: true,
        methodDisplayName: true,
        createdAt: true,
        approvedAt: true,
        approvedByAdminId: true,
      },
      orderBy: { createdAt: "desc" },
    })

    // Group transactions by student and semester
    const transactionsByStudent = new Map<string, Map<number, typeof transactions>>()
    
    transactions.forEach(transaction => {
      if (!transactionsByStudent.has(transaction.studentCode)) {
        transactionsByStudent.set(transaction.studentCode, new Map())
      }
      const studentTransactions = transactionsByStudent.get(transaction.studentCode)!
      if (!studentTransactions.has(transaction.semester)) {
        studentTransactions.set(transaction.semester, [])
      }
      studentTransactions.get(transaction.semester)!.push(transaction)
    })

    // Define transaction type for filtering
    type Transaction = typeof transactions[0]

    // Build response with semester grouping
    const rows = students.map((student) => {
      const studentTransactions = transactionsByStudent.get(student.studentCode) || new Map()
      const semesterGroups = Array.from(studentTransactions.entries()).map(([semester, trans]) => {
        const pending = trans.filter((t: Transaction) => t.status === PaymentStatus.PENDING)
        const success = trans.filter((t: Transaction) => t.status === PaymentStatus.APPROVED)
        const failed = trans.filter((t: Transaction) => t.status === PaymentStatus.FAILED)
        
        return {
          semester,
          transactions: trans.map((t: Transaction) => ({
            id: t.id,
            amount: t.amount,
            balance: t.balance,
            method: t.methodDisplayName || t.methodType || 'Unknown',
            status: t.status,
            createdAt: t.createdAt.toISOString(),
            approvedAt: t.approvedAt?.toISOString() || null,
          })),
          summary: {
            totalAmount: trans.reduce((sum: number, t: Transaction) => sum + t.amount, 0),
            pendingCount: pending.length,
            successCount: success.length,
            failedCount: failed.length,
            lastPaymentAt: trans[0]?.createdAt.toISOString() || null,
          }
        }
      }).sort((a, b) => b.semester - a.semester)

      return {
        studentCode: student.studentCode,
        name: student.name,
        faculty: student.faculty?.displayName || 'Unknown',
        facultyCode: student.faculty?.id || 'Unknown',
        department: student.department?.name || null,
        currentSemester: student.currentSemester,
        degreeType: student.degreeType,
        transactions: [], // Legacy field for compatibility
        semesterGroups,
        overallSummary: {
          totalAmount: transactions.filter(t => t.studentCode === student.studentCode && t.status === PaymentStatus.APPROVED).reduce((sum, t) => sum + t.amount, 0),
          pendingCount: transactions.filter(t => t.studentCode === student.studentCode && t.status === PaymentStatus.PENDING).length,
          successCount: transactions.filter(t => t.studentCode === student.studentCode && t.status === PaymentStatus.APPROVED).length,
          failedCount: transactions.filter(t => t.studentCode === student.studentCode && t.status === PaymentStatus.FAILED).length,
        }
      }
    })

    // Calculate overall summary
    const allTransactions = await prisma.studentTransaction.findMany({
      where: { studentCode: { in: studentCodes } },
      select: { amount: true, status: true },
    })

    const summary = {
      totalAmount: allTransactions.filter(t => t.status === PaymentStatus.APPROVED).reduce((sum, t) => sum + t.amount, 0),
      pendingCount: allTransactions.filter(t => t.status === PaymentStatus.PENDING).length,
      successCount: allTransactions.filter(t => t.status === PaymentStatus.APPROVED).length,
      failedCount: allTransactions.filter(t => t.status === PaymentStatus.FAILED).length,
    }

    return NextResponse.json({ 
      success: true, 
      data: { 
        page, 
        pageSize, 
        rows, 
        summary 
      } 
    })
  } catch (error) {
    console.error('Finance payments error:', error)
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch finance payments" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] as Role[] })