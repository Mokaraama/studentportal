import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/jwt"
import { extractTokenFromHeader } from "@/lib/auth/jwt"

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const token = extractTokenFromHeader(request.headers.get("authorization"))
    if (!token) {
      return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED", message: "No token provided" } }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload || (payload.role !== "ADMIN" && payload.role !== "SUPERADMIN")) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Access denied" } }, { status: 403 })
    }

    const body = await request.json() as { name?: string; facultyId?: string; degreeType?: "BACHELOR" | "MASTER" }
    
    // Check for duplicate department name under the same faculty
    if (body.name && body.facultyId) {
      const existingDept = await prisma.department.findFirst({
        where: { 
          name: body.name,
          facultyId: body.facultyId,
          id: { not: params.id }
        }
      })
      if (existingDept) {
        return NextResponse.json({ success: false, error: { code: "CONFLICT", message: "Department name already exists under this faculty" } }, { status: 409 })
      }
    }

    const updated = await prisma.department.update({ 
      where: { id: params.id }, 
      data: { 
        name: body.name,
        facultyId: body.facultyId,
        degreeType: body.degreeType 
      }, 
      select: { 
        id: true, 
        name: true, 
        facultyId: true,
        degreeType: true,
        faculty: {
          select: {
            id: true,
            name: true,
            displayName: true
          }
        }
      } 
    })
    return NextResponse.json({ success: true, data: updated })
  } catch (error) {
    console.error("Update department error:", error)
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const token = extractTokenFromHeader(request.headers.get("authorization"))
    if (!token) {
      return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED", message: "No token provided" } }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload || (payload.role !== "ADMIN" && payload.role !== "SUPERADMIN")) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Access denied" } }, { status: 403 })
    }

    const department = await prisma.department.findUnique({ 
      where: { id: params.id }, 
      select: { 
        id: true,
        _count: {
          select: {
            students: true,
            courses: true,
            admins: true
          }
        }
      } 
    })
    if (!department) {
      return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Department not found" } }, { status: 404 })
    }

    // Check if department has any dependencies
    if (department._count.students > 0 || department._count.courses > 0 || department._count.admins > 0) {
      return NextResponse.json({ 
        success: false, 
        error: { 
          code: "CONFLICT", 
          message: "Cannot delete department with existing students, courses, or admins",
          details: {
            students: department._count.students,
            courses: department._count.courses,
            admins: department._count.admins
          }
        } 
      }, { status: 409 })
    }

    await prisma.department.delete({ where: { id: params.id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Delete department error:", error)
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } }, { status: 500 })
  }
}
