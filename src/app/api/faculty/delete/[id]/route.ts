import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { PrismaClientKnownRequestError, PrismaClientInitializationError, PrismaClientValidationError } from "@prisma/client/runtime/library"

export const DELETE = withAuth(async (req: AuthenticatedRequest, { params }: { params: { id: string } }) => {
  try {
    const url = new URL(req.url)
    const seg = url.pathname.split("/")
    const last = seg[seg.length - 1]
    const id = (params?.id ?? last) as string
    if (!id || id === "undefined" || id === "null") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Missing faculty id in URL" } },
        { status: 400 },
      )
    }

    const faculty = await prisma.faculty.findUnique({
      where: { id },
      select: {
        id: true,
        _count: { select: { students: true, courses: true, departments: true, semesterFees: true, admins: true } },
      },
    })
    if (!faculty) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Faculty not found" } },
        { status: 404 },
      )
    }

    // Prevent deletion if students or courses exist (to avoid data loss)
    if (faculty._count.students > 0 || faculty._count.courses > 0) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "CONFLICT",
            message: "Cannot delete faculty with existing students or courses",
            details: { students: faculty._count.students, courses: faculty._count.courses },
          },
        },
        { status: 409 },
      )
    }

    // Clean up dependent records that block deletion
    if (faculty._count.departments > 0) {
      await prisma.department.deleteMany({ where: { facultyId: id } })
    }
    if (faculty._count.semesterFees > 0) {
      await prisma.semesterFee.deleteMany({ where: { facultyId: id } })
    }
    if (faculty._count.admins > 0) {
      await prisma.admin.updateMany({ where: { facultyId: id }, data: { facultyId: null } })
    }

    // Timetable entries are set to cascade in schema; no manual deletion required

    await prisma.faculty.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (err) {
    if (err instanceof PrismaClientInitializationError) {
      return NextResponse.json(
        { success: false, error: { code: "DATABASE_UNAVAILABLE", message: "Database service unavailable" } },
        { status: 503 },
      )
    }
    if (err instanceof PrismaClientKnownRequestError) {
      if (err.code === "P2003") {
        return NextResponse.json(
          { success: false, error: { code: "CONFLICT", message: "Faculty has related records and cannot be deleted" } },
          { status: 409 },
        )
      }
      if (err.code === "P2025") {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "Faculty not found" } },
          { status: 404 },
        )
      }
      return NextResponse.json(
        { success: false, error: { code: "DATABASE_ERROR", message: err.message } },
        { status: 400 },
      )
    }
    const name = (err as any)?.name
    if (err instanceof PrismaClientValidationError || name === "PrismaClientValidationError") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: (err as any)?.message || "Invalid request" } },
        { status: 400 },
      )
    }
    console.error("DELETE /api/faculty/delete/[id] error:", err)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] })
