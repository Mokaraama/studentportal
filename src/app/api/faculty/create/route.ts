import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { $Enums } from "@prisma/client"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"

type Body = { name: string; degreeType: "BACHELOR" | "MASTER"; displayName?: string; departments?: string[] }

export const POST = withAuth(async (req: AuthenticatedRequest) => {
  try {
    const body = (await req.json()) as Body
    if (!body?.name || !body?.degreeType) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "name and degreeType are required" } },
        { status: 400 },
      )
    }

    const duplicate = await prisma.faculty.findFirst({ where: { name: body.name } })
    if (duplicate) {
      return NextResponse.json(
        { success: false, error: { code: "CONFLICT", message: "Faculty name already exists" } },
        { status: 409 },
      )
    }

    const faculty = await prisma.faculty.create({
      data: {
        name: body.name,
        displayName: body.displayName || body.name,
        degreeType: body.degreeType === "MASTER" ? $Enums.DegreeType.MASTER : $Enums.DegreeType.BACHELOR,
      },
      select: { id: true, name: true, displayName: true, degreeType: true, createdAt: true, updatedAt: true },
    })

    if (Array.isArray(body.departments) && body.departments.length > 0) {
      const uniqueNames = Array.from(new Set(body.departments.map(d => d.trim()).filter(Boolean)))
      if (uniqueNames.length > 0) {
        await prisma.$transaction(
          uniqueNames.map((deptName) =>
            prisma.department.create({
              data: {
                name: deptName,
                facultyId: faculty.id,
                degreeType: faculty.degreeType,
              },
            }),
          ),
        )
      }
    }

    return NextResponse.json({ success: true, data: { ...faculty, code: generateShortCode(faculty.displayName || faculty.name) } }, { status: 201 })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] })

function generateShortCode(name: string): string {
  const stop = new Set(["of", "and", "the", "in", "on", "&", "for"])
  return name
    .replace(/&/g, " and ")
    .toLowerCase()
    .split(/[^a-zA-Z]+/)
    .filter((w) => w && !stop.has(w))
    .map((w) => w[0].toUpperCase())
    .join("")
}