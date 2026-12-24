import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { $Enums } from "@prisma/client"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { PrismaClientKnownRequestError, PrismaClientInitializationError, PrismaClientValidationError } from "@prisma/client/runtime/library"

type Body = { name?: string; degreeType?: "BACHELOR" | "MASTER"; displayName?: string }

export const PUT = withAuth(async (req: AuthenticatedRequest, { params }: { params: { id: string } }) => {
  try {
    let body: Body | null = null
    try {
      body = (await req.json()) as Body
    } catch {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "Invalid or missing JSON body" } },
        { status: 400 },
      )
    }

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

    const name = typeof body?.name === "string" ? body.name.trim() : undefined
    const displayName = typeof body?.displayName === "string" ? body.displayName.trim() : undefined
    const degree = typeof body?.degreeType === "string" ? body.degreeType.toUpperCase() as Body["degreeType"] : undefined

    if (name !== undefined && name.length === 0) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Faculty name is required" } },
        { status: 400 },
      )
    }

    if (degree && degree !== "BACHELOR" && degree !== "MASTER") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Degree type must be BACHELOR or MASTER" } },
        { status: 400 },
      )
    }

    if (name) {
      const exists = await prisma.faculty.findFirst({ where: { id: { not: id }, name } })
      if (exists) {
        return NextResponse.json(
          { success: false, error: { code: "CONFLICT", message: "Faculty name already exists" } },
          { status: 409 },
        )
      }
    }

    const updated = await prisma.faculty.update({
      where: { id },
      data: {
        name,
        displayName,
        degreeType: degree
          ? degree === "MASTER" ? $Enums.DegreeType.MASTER : $Enums.DegreeType.BACHELOR
          : undefined,
      },
      select: { id: true, name: true, displayName: true, degreeType: true, createdAt: true, updatedAt: true },
    })
    return NextResponse.json({ success: true, data: updated })
  } catch (err) {
    if (err instanceof PrismaClientInitializationError) {
      return NextResponse.json(
        { success: false, error: { code: "DATABASE_UNAVAILABLE", message: "Database service unavailable" } },
        { status: 503 },
      )
    }
    if (err instanceof PrismaClientKnownRequestError) {
      if (err.code === "P2002") {
        return NextResponse.json(
          { success: false, error: { code: "CONFLICT", message: "Faculty name already exists" } },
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
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] })
