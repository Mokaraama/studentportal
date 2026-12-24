import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/jwt"
import { extractTokenFromHeader } from "@/lib/auth/jwt"

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const token = extractTokenFromHeader(req.headers.get("authorization"))
    if (!token) return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED", message: "No token" } }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || (payload.role !== "ADMIN" && payload.role !== "SUPERADMIN")) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Access denied" } }, { status: 403 })
    }

    let body: { name?: string; displayName?: string; degreeType?: "BACHELOR" | "MASTER" } | null = null
    try {
      body = await req.json()
    } catch {
      return NextResponse.json({ success: false, error: { code: "BAD_REQUEST", message: "Invalid or missing JSON body" } }, { status: 400 })
    }
    if (body === null) {
      return NextResponse.json({ success: false, error: { code: "BAD_REQUEST", message: "Invalid or missing JSON body" } }, { status: 400 })
    }
    
    // Check if faculty name already exists (excluding current faculty)
    if (body.name) {
      const existingFaculty = await prisma.faculty.findFirst({
        where: { 
          name: body.name,
          id: { not: params.id }
        }
      })
      if (existingFaculty) {
        return NextResponse.json({ success: false, error: { code: "CONFLICT", message: "Faculty name already exists" } }, { status: 409 })
      }
    }

    const updated = await prisma.faculty.update({
      where: { id: params.id },
      data: {
        name: body?.name,
        displayName: body?.displayName,
        degreeType: body?.degreeType ? (body.degreeType === "MASTER" ? "MASTER" : "BACHELOR") : undefined,
      },
      select: { id: true, name: true, displayName: true, degreeType: true, createdAt: true, updatedAt: true },
    })
    return NextResponse.json({ success: true, data: updated })
  } catch (error) {
    console.error("Update faculty error:", error)
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const token = extractTokenFromHeader(req.headers.get("authorization"))
    if (!token) return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED", message: "No token" } }, { status: 401 })
    const payload = verifyToken(token)
    if (!payload || (payload.role !== "ADMIN" && payload.role !== "SUPERADMIN")) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Access denied" } }, { status: 403 })
    }

    const faculty = await prisma.faculty.findUnique({ 
      where: { id: params.id }, 
      select: { 
        id: true,
        _count: {
          select: {
            students: true,
            courses: true,
            departments: true,
            semesterFees: true
          }
        }
      } 
    })
    if (!faculty) return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Faculty not found" } }, { status: 404 })

    // Delete departments first (cascade will handle this, but explicit for clarity)
    if (faculty._count.departments > 0) {
      await prisma.department.deleteMany({ where: { facultyId: params.id } })
    }

    await prisma.faculty.delete({ where: { id: params.id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Delete faculty error:", error)
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } }, { status: 500 })
  }
}
