import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { withAuth } from "@/lib/auth/middleware"

async function handler() {
  try {
    const students = await prisma.student.findMany({
      select: {
        id: true,
        studentCode: true,
        name: true,
        facultyId: true,
        faculty: { select: { name: true, displayName: true } },
        degreeType: true,
        departmentId: true,
        year: true,
        shift: true,
        currentSemester: true,
        isActive: true,
        isScholarship: true,
        user: {
          select: {
            phone: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    })

    const transformed = students.map(student => ({
      studentCode: student.studentCode,
      name: student.name,
      phone: student.user.phone,
      faculty: student.faculty?.displayName || student.faculty?.name || "",
      facultyId: student.facultyId,
      degreeType: student.degreeType,
      departmentId: student.departmentId || undefined,
      year: student.year,
      shift: student.shift,
      currentSemester: student.currentSemester,
      isActive: student.isActive,
      isScholarship: student.isScholarship
    }))

    return NextResponse.json({ success: true, data: transformed })
  } catch (error) {
    console.error("Error fetching students (superadmin):", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export const GET = withAuth(handler, { roles: ["SUPERADMIN"] })