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
        { success: false, error: { code: "VALIDATION_ERROR", message: "Missing department id in URL" } },
        { status: 400 },
      )
    }

    const department = await prisma.department.findUnique({
      where: { id },
      select: {
        id: true,
        _count: { select: { students: true, courses: true, admins: true } },
      },
    })
    if (!department) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Department not found" } },
        { status: 404 },
      )
    }

    if (department._count.students > 0 || department._count.courses > 0 || department._count.admins > 0) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "CONFLICT",
            message: "Cannot delete department with existing students, courses, or admins",
            details: {
              students: department._count.students,
              courses: department._count.courses,
              admins: department._count.admins,
            },
          },
        },
        { status: 409 },
      )
    }

    await prisma.department.delete({ where: { id } })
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
          { success: false, error: { code: "CONFLICT", message: "Department has related records and cannot be deleted" } },
          { status: 409 },
        )
      }
      if (err.code === "P2025") {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "Department not found" } },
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
    console.error("Delete department error:", err)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] })
