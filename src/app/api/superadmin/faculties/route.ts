import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/jwt"
import { extractTokenFromHeader } from "@/lib/auth/jwt"
import { $Enums } from "@prisma/client"

export async function GET(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get("authorization"))
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "UNAUTHORIZED", message: "No token provided" },
        },
        { status: 401 },
      )
    }

    const payload = verifyToken(token)
    if (!payload || payload.role !== "SUPERADMIN") {
      return NextResponse.json(
        {
          success: false,
          error: { code: "FORBIDDEN", message: "Access denied" },
        },
        { status: 403 },
      )
    }

    const degree = new URL(req.url).searchParams.get("degree")
    const includeDepartments = new URL(req.url).searchParams.get("includeDepartments") === "true"
    const where = degree
      ? { degreeType: degree === "MASTER" ? $Enums.DegreeType.MASTER : $Enums.DegreeType.BACHELOR }
      : undefined

    const faculties = await prisma.faculty.findMany({
      where,
      select: {
        id: true,
        name: true,
        displayName: true,
        degreeType: true,
        createdAt: true,
        updatedAt: true,
        _count: includeDepartments
          ? {
              select: {
                departments: true,
                students: true,
                courses: true,
              },
            }
          : undefined,
        ...(includeDepartments
          ? {
              departments: {
                select: {
                  id: true,
                  name: true,
                  degreeType: true,
                  _count: {
                    select: {
                      students: true,
                      courses: true,
                    },
                  },
                },
                orderBy: { name: "asc" },
              },
            }
          : {}),
      },
      orderBy: { name: "asc" },
    })

    return NextResponse.json({
      success: true,
      data: faculties,
    })
  } catch (error) {
    console.error("Get faculties error:", error)
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Internal server error" },
      },
      { status: 500 },
    )
  }
}
