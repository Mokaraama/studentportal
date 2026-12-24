import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"

export const GET = withAuth(async (_req: AuthenticatedRequest, { params }: { params: { id: string } }) => {
  try {
    const department = await prisma.department.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        name: true,
        facultyId: true,
        degreeType: true,
        createdAt: true,
        updatedAt: true,
        faculty: { select: { id: true, name: true } },
        _count: { select: { students: true, courses: true, admins: true } },
      },
    })
    if (!department) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Department not found" } },
        { status: 404 },
      )
    }
    return NextResponse.json({ success: true, data: department })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] })