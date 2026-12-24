import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"

export async function GET(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Invalid token" } },
        { status: 401 }
      )
    }

    // Only admins can get the list of available superadmins
    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only admins can view superadmins" } },
        { status: 403 }
      )
    }

    // Get all active superadmins
    const superadmins = await prisma.admin.findMany({
      where: {
        user: {
          isActive: true,
          role: "SUPERADMIN"
        }
      },
      select: {
        id: true,
        name: true,
        user: {
          select: {
            email: true,
            createdAt: true
          }
        }
      },
      orderBy: {
        name: 'asc'
      }
    })

    return NextResponse.json({
      success: true,
      data: { superadmins }
    })

  } catch (error) {
    console.error("Error fetching superadmins:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to fetch superadmins" } },
      { status: 500 }
    )
  }
}