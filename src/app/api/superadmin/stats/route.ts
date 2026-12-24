import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { withAuth } from "@/lib/auth/middleware"
import { Role } from "@prisma/client"

async function handler() {
  try {
    const [totalStudents, totalAdmins, totalFaculties, activeUsers, scholarshipStudents, facultyCountsRaw] = await Promise.all([
      prisma.student.count(),
      prisma.user.count({ where: { role: { in: [Role.ADMIN, Role.SUPERADMIN] } } }),
      prisma.faculty.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.student.count({ where: { isScholarship: true } }),
      prisma.student.groupBy({ by: ['facultyId'], _count: { _all: true } }),
    ])

    // Naive health metric for now
    const systemHealth = 100

    return NextResponse.json({
      success: true,
      data: {
        totalStudents,
        totalAdmins,
        totalFaculties,
        systemHealth,
        activeUsers,
        scholarshipStudents,
        facultyCounts: facultyCountsRaw,
      },
    })
  } catch (error) {
    console.error("Superadmin stats fetch error:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to fetch stats" } },
      { status: 500 },
    )
  }
}

export const GET = withAuth(handler, { roles: [Role.SUPERADMIN] })
