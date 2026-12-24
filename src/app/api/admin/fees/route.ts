import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"

/**
 * POST /api/admin/fees
 * Body: { studentCode: string, semester: number, academicYear: number, feePaid: boolean }
 * Upserts AcademicRecord.feePaid for the given semester. If record doesn't exist, creates a minimal one.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json().catch(() => null) as {
      studentCode?: string
      semester?: number
      academicYear?: number
      feePaid?: boolean
    } | null

    if (!body?.studentCode || !body?.semester || !body?.academicYear || typeof body.feePaid !== "boolean") {
      return NextResponse.json({ error: "Missing or invalid fields" }, { status: 400 })
    }

    const { studentCode, semester, academicYear, feePaid } = body

    // Ensure student exists and check scholarship: if scholarship, disallow toggling feePaid
    const student = await prisma.student.findUnique({ where: { studentCode } })
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 })
    }
    if (student.isScholarship) {
      return NextResponse.json({ error: "Student is on scholarship; no fee status needed" }, { status: 400 })
    }

    // Upsert AcademicRecord for the given semester/year
    const record = await prisma.academicRecord.upsert({
      where: {
        studentCode_semester_academicYear: {
          studentCode,
          semester,
          academicYear,
        },
      },
      create: {
        studentCode,
        semester,
        academicYear,
        semesterGPA: 0,
        cumulativeGPA: 0,
        creditsEarned: 0,
        totalCredits: 0,
        feePaid,
      },
      update: {
        feePaid,
      },
    })

    return NextResponse.json({ success: true, data: { record } })
  } catch (error) {
    console.error("Error updating fee status:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
