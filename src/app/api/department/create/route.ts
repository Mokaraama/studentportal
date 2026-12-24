import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { $Enums } from "@prisma/client"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"

type Body = { name: string; facultyId: string; degreeType: "BACHELOR" | "MASTER" }

export const POST = withAuth(async (req: AuthenticatedRequest) => {
  try {
    const body = (await req.json()) as Body
    if (!body?.name || !body?.facultyId || !body?.degreeType) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "name, degreeType and facultyId are required" } },
        { status: 400 },
      )
    }

    const requestedDegree = body.degreeType === "MASTER" ? $Enums.DegreeType.MASTER : $Enums.DegreeType.BACHELOR

    const faculty = await prisma.faculty.findUnique({ where: { id: body.facultyId }, select: { id: true, degreeType: true } })
    if (!faculty) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Faculty not found" } },
        { status: 404 },
      )
    }

    const duplicateSameFaculty = await prisma.department.findFirst({ where: { name: body.name, facultyId: body.facultyId } })
    if (duplicateSameFaculty) {
      return NextResponse.json(
        { success: false, error: { code: "CONFLICT", message: "Department already exists under this faculty" } },
        { status: 409 },
      )
    }

    if (requestedDegree !== faculty.degreeType) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "Department degree type must match faculty" } },
        { status: 400 },
      )
    }

    const dept = await prisma.department.create({
      data: {
        name: body.name,
        facultyId: body.facultyId,
        degreeType: faculty.degreeType,
      },
      select: {
        id: true,
        name: true,
        facultyId: true,
        degreeType: true,
        createdAt: true,
        updatedAt: true,
        faculty: { select: { id: true, name: true, displayName: true } },
      },
    })
    return NextResponse.json({ success: true, data: dept }, { status: 201 })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] })