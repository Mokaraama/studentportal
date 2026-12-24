import { type NextRequest, NextResponse } from "next/server"
import { verifyRefreshToken, generateTokens, type JWTPayload } from "@/lib/auth/jwt"
import { prisma } from "@/lib/prisma"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { refreshToken } = body

    if (!refreshToken) {
      return NextResponse.json({ success: false, error: "Refresh token is required" }, { status: 400 })
    }

    const payload = verifyRefreshToken(refreshToken)
    if (!payload) {
      return NextResponse.json({ success: false, error: "Invalid or expired refresh token" }, { status: 401 })
    }

    // Fetch latest user data
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: { student: true, admin: true },
    })

    if (!user || !user.isActive) {
      return NextResponse.json({ success: false, error: "User not found or inactive" }, { status: 401 })
    }

    // Generate proper token payload based on role
    let tokenPayload: JWTPayload = {
      id: user.id, // Default to user ID for admins/superadmins
      userId: user.id,
      role: user.role,
      email: user.email || undefined,
      phone: user.phone || undefined,
    }

    // For students, use student ID as the main ID
    if (user.role === "STUDENT" && user.student) {
      tokenPayload = {
        ...tokenPayload,
        id: user.student.id, // Use student ID as main ID
        studentCode: user.student.studentCode,
        mustChangePassword: user.student.mustChangePassword,
      }
    }

    // For admins, ensure we're using user ID
    if (user.role === "ADMIN" || user.role === "SUPERADMIN") {
      tokenPayload = {
        ...tokenPayload,
        id: user.id, // Ensure admin uses user ID
      }
    }

    const tokens = generateTokens(tokenPayload)

    return NextResponse.json({
      success: true,
      data: {
        token: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        role: user.role,
        user: {
          id: user.id,
          email: user.email,
          name: user.email?.split("@")[0] || "User",
          role: user.role,
          mustChangePassword: user.student?.mustChangePassword,
        },
      },
    })
  } catch (error) {
    console.error("[v0] Token refresh error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}