import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { prisma } from "@/lib/prisma"
import { calculateGrade } from "@/lib/ultis"

import { Shift } from "@prisma/client"

interface WhereClause {
  student: {
    isActive: boolean
    facultyId?: string
    shift?: Shift
    studentCode?: {
      contains: string
      mode: "insensitive"
    }
  }
  semester?: number
  academicYear?: number
}

interface CourseResult {
  courseCode: string
  courseName: string
  totalScore: number | null
  finalGrade: string
  gradePoints: number
  credits: number
}

interface AcademicRecordResponse {
  studentCode: string
  name: string
  faculty: {
    id: string
    name: string
    displayName: string
    degreeType: string
  }
  semester: number
  totalCourses: number
  gpa: string
  finalGPA: string
  courseResults: CourseResult[]
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const faculty = searchParams.get("faculty")
    const semester = searchParams.get("semester")
    const shift = searchParams.get("shift")
    const studentCode = searchParams.get("studentCode")

    // Build where clause for filtering with proper types
    const where: WhereClause = {
      student: {
        isActive: true,
      },
    }

    if (faculty && faculty !== "all") {
      where.student.facultyId = faculty
    }

    if (semester && semester !== "all") {
      where.semester = parseInt(semester)
    }

    if (shift && shift !== "all") {
      where.student.shift = shift as Shift
    }

    if (studentCode) {
      where.student.studentCode = {
        contains: studentCode,
        mode: "insensitive",
      }
    }

    // Fetch academic records with related data
    const academicRecords = await prisma.academicRecord.findMany({
      where,
      include: {
        student: {
          select: {
            studentCode: true,
            name: true,
            faculty: true,
            currentSemester: true,
            shift: true,
          },
        },
      },
      orderBy: [
        { student: { facultyId: "asc" } },
        { semester: "asc" },
        { student: { studentCode: "asc" } },
      ],
    })

    // Fetch results for each academic record to calculate course details
    const recordsWithDetails: AcademicRecordResponse[] = await Promise.all(
      academicRecords.map(async (record) => {
        // Get all results for this student in this semester
        const results = await prisma.result.findMany({
          where: {
            studentCode: record.student.studentCode,
            semester: record.semester,
            academicYear: record.academicYear,
          },
          include: {
            course: {
              select: {
                courseCode: true,
                name: true,
                credits: true,
              },
            },
          },
        })

        // Transform results to course results
        const courseResults: CourseResult[] = results.map((result) => ({
          courseCode: result.course.courseCode,
          courseName: result.course.name,
          totalScore: result.totalScore,
          finalGrade: (() => {
            if (result.totalScore == null) return "N/A"
            return calculateGrade(result.totalScore).letter
          })(),
          gradePoints: (() => {
            if (result.totalScore == null) return 0
            return calculateGrade(result.totalScore).gpa
          })(),
          credits: result.course.credits,
        }))

        return {
          studentCode: record.student.studentCode,
          name: record.student.name,
          faculty: record.student.faculty,
          semester: record.semester,
          totalCourses: results.length,
          gpa: record.semesterGPA.toFixed(2),
          finalGPA: record.cumulativeGPA.toFixed(2),
          courseResults,
        }
      })
    )

    return NextResponse.json({
      success: true,
      data: recordsWithDetails,
    })
  } catch (error) {
    console.error("Failed to fetch academic records:", error)
    return NextResponse.json(
      { error: "Failed to fetch academic records" },
      { status: 500 }
    )
  }
}