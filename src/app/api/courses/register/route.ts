import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { type NextRequest, NextResponse } from "next/server"
// import { verifyToken } from "@/lib/auth/middleware"
// import prisma from "@/lib/prisma"
import { z } from "zod"


const registerSchema = z.object({
  courseId: z.string(),
})

export async function POST(request: NextRequest) {
  try {
    const user = await verifyToken(request)

    if (!user || user.role !== "STUDENT") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { courseId } = registerSchema.parse(body)

    const student = await prisma.student.findUnique({
      where: { id: user.id }, // user.id is the student's primary key from JWT
    })

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 })
    }

    // Find course by its primary id and use its courseCode for registrations
    const course = await prisma.course.findUnique({ where: { id: courseId } })
    if (!course) {
      return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Course not found" } }, { status: 404 })
    }

    // Check if already registered for this course in current term
    const existing = await prisma.courseRegistration.findFirst({
      where: {
        studentCode: student.studentCode,
        courseCode: course.courseCode,
        status: { in: ["PENDING", "APPROVED", "REGISTERED"] },
        semester: student.currentSemester,
        academicYear: student.entryYear,
      },
    })

    if (existing) {
      return NextResponse.json({ success: false, error: { code: "ALREADY_REGISTERED", message: "Already registered for this course" } }, { status: 400 })
    }

    // Create registration using studentCode and courseCode
    const registration = await prisma.courseRegistration.create({
      data: {
        studentCode: student.studentCode,
        courseCode: course.courseCode,
        semester: student.currentSemester,
        academicYear: student.entryYear,
        status: "PENDING",
      },
      include: {
        course: {
          include: {
            faculty: true,
            department: true,
          },
        },
      },
    })

    return NextResponse.json({ success: true, data: { registration } })
  } catch (error) {
    console.error("Error registering for course:", error)
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } }, { status: 500 })
  }
}
