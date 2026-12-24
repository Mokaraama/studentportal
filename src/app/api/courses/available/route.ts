import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"

// Timeout helper to prevent hanging queries
const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> => {
  return new Promise((resolve, reject) => {
    let timeoutId: NodeJS.Timeout | null = null
    let settled = false

    const cleanup = () => {
      if (timeoutId) {
        clearTimeout(timeoutId)
        timeoutId = null
      }
    }

    timeoutId = setTimeout(() => {
      if (!settled) {
        settled = true
        cleanup()
        reject(new Error(`Operation timed out after ${ms}ms`))
      }
    }, ms)

    promise.then(
      (result) => {
        if (!settled) {
          settled = true
          cleanup()
          resolve(result)
        }
      },
      (error) => {
        if (!settled) {
          settled = true
          cleanup()
          reject(error)
        }
      }
    )
  })
}

export async function GET(request: NextRequest) {
  try {
    const user = await withTimeout(verifyToken(request), 5000)

    if (!user || user.role !== "STUDENT") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const student = await withTimeout(
      prisma.student.findUnique({
        where: { studentCode: user.studentCode },
        select: {
          currentSemester: true,
          departmentId: true,
          facultyId: true,
        },
      }),
      8000
    )

    if (!student || !student.facultyId) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 })
    }

    // Get available courses with timeout and optimized query
    const courses = await withTimeout(
      prisma.course.findMany({
        where: {
          semesterOffered: student.currentSemester,
          facultyId: student.facultyId,
          ...(student.currentSemester >= 8 && student.departmentId
            ? { departmentId: student.departmentId }
            : {}),
          isActive: true, // Only get active courses
        },
        select: {
          id: true,
          courseCode: true,
          name: true,
          credits: true,
          semesterOffered: true,
          faculty: { select: { name: true } },
          department: { select: { name: true } },
          _count: {
            select: { registrations: true },
          },
        },
        take: 500, // Limit results to prevent large queries
      }),
      10000
    )

    // Map to expected format
    const mappedCourses = courses.map((c) => ({
      id: c.id,
      courseCode: c.courseCode,
      courseName: c.name,
      credits: c.credits,
      semesterOffered: c.semesterOffered,
      faculty: c.faculty,
      department: c.department,
      registrationCount: c._count.registrations,
    }))

    return NextResponse.json({ courses: mappedCourses })
  } catch (error) {
    if (error instanceof Error && error.message.includes("timed out")) {
      return NextResponse.json(
        { error: "Request timeout. Please try again." },
        { status: 504 }
      )
    }
    console.error("Error fetching available courses:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
