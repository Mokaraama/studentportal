import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { calculateGrade } from "@/lib/ultis"

export async function POST(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const rowsInput: unknown = Array.isArray(body) ? body : body?.rows
    if (!Array.isArray(rowsInput)) {
      return NextResponse.json({ error: "Invalid payload, expected rows array" }, { status: 400 })
    }

    const rows = (
      rowsInput as Array<{
        studentCode: string
        courseCode: string
        totalScore: number
        semester?: number
        academicYear?: number
      }>
    ).map((row) => ({
      studentCode: String(row.studentCode || "").trim(),
      courseCode: String(row.courseCode || "").trim(),
      totalScore: Number(row.totalScore),
      semester: row.semester ? Number(row.semester) : undefined,
      academicYear: row.academicYear ? Number(row.academicYear) : undefined,
    }))

    const created: Array<{ studentCode: string; courseCode: string }> = []
    const updated: Array<{ studentCode: string; courseCode: string }> = []
    const failures: Array<{ row: number; error: string; studentCode?: string; courseCode?: string }> = []

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]
      const sc = r.studentCode
      const cc = r.courseCode

      if (!sc || !cc) {
        failures.push({ row: i + 1, error: "Missing studentCode or courseCode", studentCode: sc, courseCode: cc })
        continue
      }

      const total = r.totalScore
      if (!Number.isFinite(total) || total < 0 || total > 100) {
        failures.push({ row: i + 1, error: "Invalid totalScore (must be 0-100)", studentCode: sc, courseCode: cc })
        continue
      }

      const student = await prisma.student.findUnique({ where: { studentCode: sc } })
      if (!student) {
        failures.push({ row: i + 1, error: `Student not found: ${sc}`, studentCode: sc, courseCode: cc })
        continue
      }

      const course = await prisma.course.findUnique({ where: { courseCode: cc } })
      if (!course) {
        failures.push({ row: i + 1, error: `Course not found: ${cc}`, studentCode: sc, courseCode: cc })
        continue
      }

      const semester = r.semester || student.currentSemester || 1
      const academicYear = r.academicYear || new Date().getFullYear()

      try {
        const existing = await prisma.result.findFirst({
          where: {
            studentCode: sc,
            courseCode: cc,
            semester: semester,
            academicYear: academicYear,
          },
        })

        const grade = calculateGrade(total).letter

        if (existing) {
          await prisma.result.update({
            where: { id: existing.id },
            data: {
              totalScore: total,
              finalGrade: grade,
              createdByAdminId: user.userId,
            },
          })
          updated.push({ studentCode: sc, courseCode: cc })
        } else {
          await prisma.result.create({
            data: {
              studentCode: sc,
              courseCode: course.courseCode,
              semester: semester,
              academicYear: academicYear,
              totalScore: total,
              finalGrade: grade,
              createdByAdminId: user.userId,
            },
          })
          created.push({ studentCode: sc, courseCode: cc })
        }

        try {
          await prisma.notification.create({
            data: {
              recipientStudentCode: sc,
              type: "RESULT",
              title: `Result posted: ${course.courseCode}`,
              message: `Your result for ${course.courseCode} (Semester ${semester}/${academicYear}) has been posted. Grade: ${grade}`,
              data: {
                courseCode: course.courseCode,
                semester: semester,
                academicYear: academicYear,
                grade: grade,
                totalScore: total,
              },
              createdByAdminId: user.userId,
            },
          })
        } catch (notifErr) {
          console.error("Notification error:", notifErr)
          // Don't fail the upload if notification fails
        }

        const resultCount = await prisma.result.count({
          where: { studentCode: sc, semester: semester, academicYear: academicYear },
        })

        const required = semester >= 1 && semester <= 7 ? 5 : semester >= 8 && semester <= 9 ? 3 : 0
        if (required && resultCount >= required && student.currentSemester === semester) {
          await prisma.student.update({
            where: { studentCode: sc },
            data: { currentSemester: Math.min(semester + 1, 9) },
          })
        }
      } catch (err) {
        console.error("Error processing row:", err)
        failures.push({ row: i + 1, error: "Failed to process row", studentCode: sc, courseCode: cc })
      }
    }

    // Log summary for debugging
    console.log("Result upload summary:", {
      total: rows.length,
      created: created.length,
      updated: updated.length,
      failures: failures.length,
    })

    if (failures.length > 0) {
      console.error("Result upload failures:", failures)
    }

    const summary = {
      total: rows.length,
      successes: created.length + updated.length,
      created: created.length,
      updated: updated.length,
      failures: failures.length,
      failureDetails: failures,
    }

    return NextResponse.json({
      success: failures.length === 0,
      summary,
      created,
      updated,
      failures,
    })
  } catch (error: unknown) {
    console.error("Error uploading results:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
