import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { $Enums } from "@prisma/client"
import { verifyToken, extractTokenFromHeader } from "@/lib/auth/jwt"

export async function GET(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get("Authorization"))
    if (!token) return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED", message: "No token provided" } }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || (payload.role !== "ADMIN" && payload.role !== "SUPERADMIN")) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Access denied" } }, { status: 403 })
    }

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
    const mapped = faculties.map((f) => ({
      ...f,
      code: generateShortCode(f.displayName || f.name),
    }))
    return NextResponse.json({ success: true, data: mapped })
  } catch (error) {
    console.error("Get faculties error:", error)
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get("Authorization"))
    if (!token) return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED", message: "No token provided" } }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || (payload.role !== "ADMIN" && payload.role !== "SUPERADMIN")) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Access denied" } }, { status: 403 })
    }

    const body = await req.json() as { degreeType: "BACHELOR" | "MASTER"; name: string; displayName?: string; departments?: string[] }
    if (!body || !body.degreeType || !body.name) {
      return NextResponse.json({ success: false, error: { code: "BAD_REQUEST", message: "Missing fields" } }, { status: 400 })
    }

    const duplicate = await prisma.faculty.findFirst({ where: { name: body.name } })
    if (duplicate) return NextResponse.json({ success: false, error: { code: "CONFLICT", message: "Faculty name already exists" } }, { status: 409 })

    const faculty = await prisma.faculty.create({
      data: {
        name: body.name,
        displayName: body.displayName || body.name,
        degreeType: body.degreeType === "MASTER" ? $Enums.DegreeType.MASTER : $Enums.DegreeType.BACHELOR,
      },
    })

    if (Array.isArray(body.departments) && body.departments.length > 0) {
      const uniqueNames = Array.from(new Set(body.departments.map(d => d.trim()).filter(Boolean)))
      await prisma.$transaction(uniqueNames.map((deptName) => prisma.department.create({ data: { name: deptName, facultyId: faculty.id, degreeType: faculty.degreeType } })))
    }

    return NextResponse.json({ success: true, data: { ...faculty, code: generateShortCode(faculty.displayName || faculty.name) } }, { status: 201 })
  } catch (error) {
    console.error("Create faculty error:", error)
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } }, { status: 500 })
  }
}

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
