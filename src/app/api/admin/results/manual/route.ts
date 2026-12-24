import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { calculateGrade } from "@/lib/ultis"
import { Shift } from "@prisma/client"

export async function POST(request: NextRequest) {
  try {
    const user = await verifyToken(request)

    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { results, uploadMode = "insert" } = body as {
      results: Array<{
        studentCode: string
        courseCode: string
        score: number
        semester: number
        facultyId: string
        departmentId?: string
        shift?: string
      }>
      uploadMode?: string
    }

    if (!Array.isArray(results) || results.length === 0) {
      return NextResponse.json({ error: "Results array is required and cannot be empty" }, { status: 400 })
    }

    // Align academic year with bulk upload: use current calendar year
    const academicYear = new Date().getFullYear()

    // Validate each result
    for (const result of results) {
      if (!result.studentCode || !result.courseCode || result.score === undefined || 
          !result.semester || !result.facultyId) {
        return NextResponse.json({ error: "All required fields must be provided for each result" }, { status: 400 })
      }

      if (result.score < 0 || result.score > 100) {
        return NextResponse.json({ error: `Score must be between 0 and 100 for course ${result.courseCode}` }, { status: 400 })
      }

      // Validate semester-specific requirements
      if (result.semester >= 1 && result.semester <= 7) {
        if (!result.shift) {
          return NextResponse.json({ error: `Shift is required for semester ${result.semester} in course ${result.courseCode}` }, { status: 400 })
        }
        if (result.departmentId) {
          return NextResponse.json({ error: `Department should not be provided for semester ${result.semester} in course ${result.courseCode}` }, { status: 400 })
        }
      }
      
      if (result.semester >= 8 && result.semester <= 9) {
        if (!result.departmentId) {
          return NextResponse.json({ error: `Department is required for semester ${result.semester} in course ${result.courseCode}` }, { status: 400 })
        }
        if (result.shift) {
          return NextResponse.json({ error: `Shift should not be provided for semester ${result.semester} in course ${result.courseCode}` }, { status: 400 })
        }
      }
    }

    const processed = []
    const errors = []

    for (const result of results) {
      try {
        // Find student by code, then validate faculty/shift/department like bulk upload
        const student = await prisma.student.findUnique({
          where: { studentCode: result.studentCode }
        })

        if (!student) {
          errors.push(`Student ${result.studentCode} not found`)
          continue
        }

        // Validate faculty/department/shift against the student record
        if (result.facultyId && student.facultyId !== result.facultyId) {
          errors.push(`Student ${result.studentCode} is not in the selected faculty`)
          continue
        }

        if (result.departmentId && student.departmentId !== result.departmentId) {
          errors.push(`Student ${result.studentCode} is not in the selected department`)
          continue
        }

        if (result.shift && student.shift !== (result.shift as Shift)) {
          errors.push(`Student ${result.studentCode} is not in shift ${result.shift}`)
          continue
        }

        // Find course
        const course = await prisma.course.findFirst({
          where: {
            courseCode: {
              equals: result.courseCode,
              mode: 'insensitive'
            }
          }
        })

        if (!course) {
          errors.push(`Course ${result.courseCode} not found for semester ${result.semester}`)
          continue
        }

        // Check if result already exists
        const existingResult = await prisma.result.findFirst({
          where: {
            studentCode: result.studentCode,
            courseCode: course.courseCode,
            semester: result.semester,
            academicYear: academicYear,
          }
        })

        if (existingResult && uploadMode === "insert") {
          errors.push(`Result already exists for student ${result.studentCode} in course ${result.courseCode}`)
          continue
        }

        // Calculate final grade
        const finalGrade = calculateGrade(result.score).letter

        let savedResult
        if (existingResult && uploadMode === "upsert") {
          // Update existing result
          savedResult = await prisma.result.update({
            where: { id: existingResult.id },
            data: {
              totalScore: result.score,
              finalGrade,
            }
          })
        } else {
          // Create new result
          savedResult = await prisma.result.create({
            data: {
              studentCode: result.studentCode,
              courseCode: course.courseCode,
              semester: result.semester,
              academicYear: academicYear,
              totalScore: result.score,
              finalGrade,
              createdByAdminId: user.userId,
            }
          })
        }

        processed.push(savedResult)

        // Create notification
        await prisma.notification.create({
          data: {
            recipientStudentCode: result.studentCode,
            type: "RESULT",
            title: `Result posted: ${course.courseCode}`,
            message: `Your result for ${course.courseCode} (Semester ${result.semester}/${academicYear}) has been posted. Grade: ${finalGrade}`,
            data: {
              courseCode: course.courseCode,
              semester: result.semester,
              academicYear: academicYear,
              grade: finalGrade,
              totalScore: result.score,
            },
            createdByAdminId: user.userId,
          },
        })

        // Update student semester if all courses completed (mirror bulk upload logic)
        const resultCount = await prisma.result.count({
          where: { studentCode: result.studentCode, semester: result.semester, academicYear }
        })
        const required = result.semester >= 1 && result.semester <= 7 ? 5 : result.semester >= 8 && result.semester <= 9 ? 3 : 0
        if (required && resultCount >= required && student.currentSemester === result.semester) {
          await prisma.student.update({
            where: { studentCode: result.studentCode },
            data: { currentSemester: Math.min(result.semester + 1, 9) },
          })
        }

      } catch (error) {
        console.error(`Error processing result for student ${result.studentCode} course ${result.courseCode}:`, error)
        const message = error instanceof Error ? error.message : "Unknown error"
        errors.push(`Error processing result for student ${result.studentCode} course ${result.courseCode}: ${message}`)
      }
    }

    if (processed.length === 0) {
      return NextResponse.json({
        success: false,
        message: "No results were processed",
        errors: errors
      })
    }

    return NextResponse.json({
      success: true,
      message: `${processed.length} results processed successfully`,
      processed: processed.length,
      errors: errors.length > 0 ? errors : undefined
    })

  } catch (error: unknown) {
    console.error("[v0] Error creating manual results:", error)

    const err = error as { code?: string; message?: string }
    if (err?.code === "P2002") {
      return NextResponse.json(
        { error: "A result for this student, course, semester, and academic year already exists" },
        { status: 400 },
      )
    }

    const message = err?.message || "Internal server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
