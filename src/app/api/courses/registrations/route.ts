import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"

// import prisma from "@/lib/prisma"

export async function GET(request: NextRequest) {
  try {
    const user = await verifyToken(request)

    if (!user || user.role !== "STUDENT") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const student = await prisma.student.findUnique({
      where: { studentCode: user.studentCode },
    })

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 })
    }

    const registrations = await prisma.courseRegistration.findMany({
      where: { studentCode: student.studentCode },
      include: {
        course: {
          include: {
            faculty: true,
            department: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ registrations })
  } catch (error) {
    console.error("Error fetching registrations:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
