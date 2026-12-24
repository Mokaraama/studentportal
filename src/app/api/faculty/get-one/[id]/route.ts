import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"

export const GET = withAuth(async (_req: AuthenticatedRequest, { params }: { params: { id: string } }) => {
  try {
    const faculty = await prisma.faculty.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        name: true,
        displayName: true,
        degreeType: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { departments: true, students: true, courses: true } },
      },
    })
    if (!faculty) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Faculty not found" } },
        { status: 404 },
      )
    }
    return NextResponse.json({ success: true, data: faculty })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] })
