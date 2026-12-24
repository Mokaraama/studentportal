import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { $Enums } from "@prisma/client"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"

export const GET = withAuth(async (req: AuthenticatedRequest) => {
  try {
    const url = new URL(req.url)
    const facultyId = url.searchParams.get("facultyId")
    const degree = url.searchParams.get("degree")
    const includeFaculties = url.searchParams.get("includeFaculties") === "true"

    const d = degree ? degree.trim().toUpperCase() : null
    const degEnum = d && (d.startsWith("MAS") ? $Enums.DegreeType.MASTER : d.startsWith("BAC") ? $Enums.DegreeType.BACHELOR : undefined)
    const degreeFilter = degEnum ? { degreeType: degEnum } : undefined

    const departmentSelect = {
      id: true,
      name: true,
      facultyId: true,
      degreeType: true,
      createdAt: true,
      updatedAt: true,
      faculty: { select: { id: true, name: true, displayName: true } },
      _count: { select: { students: true, courses: true, admins: true } },
    } as const

    if (includeFaculties) {
      const faculties = await prisma.faculty.findMany({
        where: {
          ...(degreeFilter ?? {}),
          ...(facultyId ? { id: facultyId } : {}),
        },
        select: {
          id: true,
          name: true,
          displayName: true,
          degreeType: true,
          createdAt: true,
          updatedAt: true,
          departments: {
            select: departmentSelect,
            orderBy: { name: "asc" },
          },
        },
        orderBy: { name: "asc" },
      })
      const mapped = faculties.map(f => ({
        ...f,
        code: generateShortCode(f.displayName || f.name),
        departments: f.departments.map(d => ({
          ...d,
          code: generateShortCode(d.name),
        })),
      }))
      return NextResponse.json({ success: true, data: mapped })
    }

    const departments = await prisma.department.findMany({
      where: {
        ...(facultyId ? { facultyId } : {}),
        ...(degreeFilter ?? {}),
      },
      select: departmentSelect,
      orderBy: { name: "asc" },
    })
    const mappedDepts = departments.map(d => ({
      ...d,
      code: generateShortCode(d.name),
      faculty: d.faculty ? { ...d.faculty, code: generateShortCode(d.faculty.displayName || d.faculty.name) } : d.faculty,
    }))
    return NextResponse.json({ success: true, data: mappedDepts })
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
