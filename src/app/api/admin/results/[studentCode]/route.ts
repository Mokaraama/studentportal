import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"

// GET - Get all results for a specific student
export async function GET(
  request: NextRequest,
  { params }: { params: { studentCode: string } }
) {
  try {
    const user = await verifyToken(request)
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { studentCode } = params

    // Verify student exists
    const student = await prisma.student.findUnique({
      where: { studentCode },
    })

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 })
    }

    // Get all results for this student
    const results = await prisma.result.findMany({
      where: { studentCode },
      include: {
        course: {
          select: {
            name: true,
            credits: true,
          },
        },
        createdByAdmin: {
          select: {
            phone: true,
          },
        },
      },
      orderBy: [{ academicYear: "desc" }, { semester: "desc" }],
    })

    return NextResponse.json({ success: true, data: results })
  } catch (error) {
    console.error("Error fetching student results:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}