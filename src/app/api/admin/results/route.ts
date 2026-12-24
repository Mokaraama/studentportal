import { NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { Prisma, $Enums } from "@prisma/client"

export async function GET(request: NextRequest) {
  try {
    // Verify user authentication
    const user = await verifyToken(request)
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get query parameters
    const { searchParams } = new URL(request.url)
    const facultyId = searchParams.get("facultyId")
    const departmentId = searchParams.get("departmentId")
    const semester = searchParams.get("semester")
    const shift = searchParams.get("shift")

    const whereClause: Prisma.ResultWhereInput = {}
    const studentFilter: Prisma.StudentWhereInput = {}

    if (semester) {
      whereClause.semester = parseInt(semester)
    }

    if (facultyId) {
      studentFilter.facultyId = facultyId
    }

    if (departmentId) {
      studentFilter.departmentId = departmentId
    }

    if (shift && shift !== 'all') {
      const map: Record<string, $Enums.Shift> = { morning: 'M', afternoon: 'A', evening: 'E' }
      const s = map[shift.toLowerCase()] || undefined
      if (s) studentFilter.shift = s
    }

    if (Object.keys(studentFilter).length > 0) {
      whereClause.student = { is: studentFilter }
    }

    // Fetch results with student and course information
    const results = await prisma.result.findMany({
      where: Object.keys(whereClause).length ? whereClause : undefined,
      include: {
        student: {
          select: {
            studentCode: true,
            name: true,
            faculty: { select: { id: true, name: true, displayName: true } },
            department: { select: { id: true, name: true } },
            shift: true,
          }
        },
        course: {
          select: {
            courseCode: true,
            name: true,
            credits: true,
          }
        },
        createdByAdmin: {
          select: {
            admin: {
              select: {
                name: true,
              }
            }
          }
        }
      },
      orderBy: [
        { studentCode: 'asc' },
        { courseCode: 'asc' }
      ]
    })

    // Format the response
    const formattedResults = results.map(result => ({
      id: result.id,
      studentCode: result.studentCode,
      studentName: result.student.name,
      courseCode: result.courseCode,
      courseTitle: result.course.name,
      courseCredits: result.course.credits,
      totalScore: result.totalScore,
      finalGrade: result.finalGrade,
      semester: result.semester,
      academicYear: result.academicYear,
      faculty: result.student.faculty?.displayName || result.student.faculty?.name || null,
      department: result.student.department?.name || null,
      shift: result.student.shift,
      enteredBy: result.createdByAdmin?.admin?.name || null,
      createdAt: result.createdAt,
      updatedAt: result.updatedAt,
    }))

    return NextResponse.json({
      success: true,
      data: formattedResults
    })

  } catch (error) {
    console.error("Error fetching results:", error)
    return NextResponse.json({ 
      error: "Internal server error" 
    }, { status: 500 })
  }
}
