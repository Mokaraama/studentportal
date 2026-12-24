import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken, extractTokenFromHeader } from "@/lib/auth/jwt"

export async function GET(request: NextRequest) {
  try {
    const token = extractTokenFromHeader(request.headers.get("authorization"))
    if (!token) return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED", message: "No token provided" } }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || (payload.role !== "ADMIN" && payload.role !== "SUPERADMIN")) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Access denied" } }, { status: 403 })
    }

    const url = new URL(request.url)
    const facultyId = url.searchParams.get("facultyId")
    const degree = url.searchParams.get("degree")
    const d = degree ? degree.trim().toUpperCase() : null
    const deg = d && (d.startsWith("MAS") ? "MASTER" : d.startsWith("BAC") ? "BACHELOR" : undefined)

    const departments = await prisma.department.findMany({
      where: {
        ...(deg ? { degreeType: deg } : {}),
        ...(facultyId ? { facultyId } : {})
      },
      select: {
        id: true,
        name: true,
        facultyId: true,
        degreeType: true,
        createdAt: true,
        updatedAt: true,
        faculty: { select: { id: true, name: true, displayName: true } },
        _count: { select: { students: true, courses: true, admins: true } },
      },
      orderBy: { name: 'asc' }
    })
    const mapped = departments.map(d => ({
      ...d,
      code: generateShortCode(d.name),
      faculty: d.faculty ? { ...d.faculty, code: generateShortCode(d.faculty.displayName || d.faculty.name) } : d.faculty,
    }))
    return NextResponse.json({ success: true, data: mapped })
  } catch (err) {
    console.error("Error fetching departments:", err)
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = extractTokenFromHeader(request.headers.get("authorization"))
    if (!token) return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED", message: "No token provided" } }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || (payload.role !== "ADMIN" && payload.role !== "SUPERADMIN")) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Access denied" } }, { status: 403 })
    }

    const body = await request.json() as { name: string; facultyId: string; degreeType?: "BACHELOR" | "MASTER" }
    if (!body || !body.name || !body.facultyId) {
      return NextResponse.json({ success: false, error: { code: "BAD_REQUEST", message: "name and facultyId required" } }, { status: 400 })
    }

    const faculty = await prisma.faculty.findUnique({ where: { id: body.facultyId }, select: { id: true } })
    if (!faculty) return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Faculty not found" } }, { status: 404 })

    const duplicate = await prisma.department.findFirst({ where: { name: body.name, facultyId: body.facultyId } })
    if (duplicate) return NextResponse.json({ success: false, error: { code: "CONFLICT", message: "Department already exists under this faculty" } }, { status: 409 })

    const dept = await prisma.department.create({ 
      data: { name: body.name, facultyId: body.facultyId, degreeType: body.degreeType === "MASTER" ? "MASTER" : "BACHELOR" },
      select: { id: true, name: true, facultyId: true, degreeType: true, createdAt: true, updatedAt: true }
    })
    return NextResponse.json({ success: true, data: { ...dept, code: generateShortCode(dept.name) } }, { status: 201 })
  } catch (err) {
    console.error("Error creating department:", err)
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
