import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { $Enums } from "@prisma/client"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"

export const GET = withAuth(async (req: AuthenticatedRequest) => {
  try {
    const degree = new URL(req.url).searchParams.get("degree")
    const where = degree ? { degreeType: degree === "MASTER" ? $Enums.DegreeType.MASTER : $Enums.DegreeType.BACHELOR } : undefined
    const faculties = await prisma.faculty.findMany({
      where,
      select: {
        id: true,
        name: true,
        displayName: true,
        degreeType: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { departments: true, students: true, courses: true } },
      },
      orderBy: { name: "asc" },
    })
    return NextResponse.json({ success: true, data: faculties })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] })
