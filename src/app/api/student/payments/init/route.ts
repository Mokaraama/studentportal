import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { $Enums } from "@prisma/client"
import { resolveSemesterFee } from "@/lib/fees-config"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"

export const GET = withAuth(async (req: AuthenticatedRequest) => {
  try {
    if (req.user.role !== "STUDENT") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only students can access" } },
        { status: 403 },
      )
    }

    const student = await prisma.student.findUnique({
      where: { studentCode: req.user.studentCode },
      select: { studentCode: true, name: true, degreeType: true, facultyId: true },
    })
    if (!student) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Student not found" } },
        { status: 404 },
      )
    }

    const balance = await prisma.studentBalance.upsert({
      where: { studentCode: student.studentCode },
      create: { studentCode: student.studentCode },
      update: {},
      select: { balance: true, phoneNumber: true },
    })

    const payments = await prisma.payment.findMany({ where: { studentCode: student.studentCode, status: "success" } })
    const totalSemesters = student.degreeType === $Enums.DegreeType.BACHELOR ? 9 : 5
    const fac = await prisma.faculty.findUnique({ where: { id: student.facultyId }, select: { name: true } })
    const facName = fac?.name || ""

    const bySemester: Record<number, number> = {}
    for (let s = 1; s <= totalSemesters; s++) bySemester[s] = 0
    for (const p of payments) {
      const md = (p.metadata as { semester?: number } | null) || null
      if (md?.semester && bySemester[md.semester] !== undefined) {
        bySemester[md.semester] += p.amount || 0
      }
    }

    const semesters = Object.entries(bySemester).map(([semester, paidAmount]) => {
      const fee = resolveSemesterFee(student.degreeType, facName, Number(semester))
      return { semester: Number(semester), paidAmount, remaining: Math.max(0, fee - paidAmount), isFullyPaid: paidAmount >= fee }
    })

    const pinRow = await prisma.$queryRaw<Array<{ paymentPinHash?: string }>>`
      SELECT "paymentPinHash" FROM "Student" WHERE "studentCode" = ${student.studentCode} LIMIT 1
    `
    const isPinSet = !!pinRow[0]?.paymentPinHash

    return NextResponse.json({
      success: true,
      data: {
        student: { code: student.studentCode, name: student.name, degreeType: student.degreeType },
        phoneNumber: balance.phoneNumber || null,
        currentBalance: balance.balance,
        semesters,
        isPinSet,
      },
    })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}, { roles: ["STUDENT"] })
