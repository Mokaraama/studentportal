import { NextResponse } from "next/server"
import { Role } from "@prisma/client"
import { AuthenticatedRequest, withAuth } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"

async function handler(req: AuthenticatedRequest) {
  try {
    const userId = req.user?.userId

    if (!userId) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "User not found" } },
        { status: 401 },
      )
    }

    // Fetch user with profile - use select for better performance
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        student: {
          select: {
            studentCode: true,
            name: true,
            faculty: true,
            departmentId: true,
            year: true,
            shift: true,
            currentSemester: true,
            mustChangePassword: true,
            isScholarship: true,
          },
        },
        admin: {
          select: {
            name: true,
            facultyId: true,
            departmentId: true,
            section: true,
          },
        },
      },
    })

    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "User not found" } },
        { status: 404 },
      )
    }

    // Build response based on role
    let profile = null
    if (user.role === Role.STUDENT && user.student) {
      profile = {
        studentCode: user.student.studentCode,
        name: user.student.name,
        faculty: user.student.faculty,
        department: user.student.departmentId,
        year: user.student.year,
        shift: user.student.shift,
        currentSemester: user.student.currentSemester,
        mustChangePassword: user.student.mustChangePassword,
        isScholarship: user.student.isScholarship,
      }
    } else if (user.role === Role.ADMIN || user.role === Role.SUPERADMIN) {
      // Allow admin authentication even if admin profile is not fully set up
      profile = {
        name: user.admin?.name || user.email?.split('@')[0] || 'Admin',
        faculty: user.admin?.facultyId || null,
        department: user.admin?.departmentId || null,
        section: user.admin?.section || null,
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          phone: user.phone,
          role: user.role,
          isActive: user.isActive,
        },
        profile,
        role: user.role, // Explicitly include role at the top level for easier access
      },
    })
  } catch (error) {
    console.error("[v0] Get user error:", error)
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "An error occurred" },
      },
      { status: 500 },
    )
  }
}

export const GET = withAuth(handler)
