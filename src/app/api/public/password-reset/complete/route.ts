import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { hashPassword } from "@/lib/auth/password"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { resetSessionId, newPassword } = body

    if (!resetSessionId || !newPassword) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "MISSING_FIELDS", message: "All fields are required" },
        },
        { status: 400 },
      )
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "WEAK_PASSWORD", message: "Password must be at least 8 characters" },
        },
        { status: 400 },
      )
    }

    // Find and validate reset token
    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { id: resetSessionId },
    })

    if (!resetToken || resetToken.expiresAt < new Date() || resetToken.usedAt) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "INVALID_TOKEN", message: "Invalid or expired reset session" },
        },
        { status: 400 },
      )
    }

    // Update password
    const newPasswordHash = await hashPassword(newPassword)
    await prisma.user.update({
      where: { id: resetToken.userId },
      data: { passwordHash: newPasswordHash },
    })

    // Mark token as used
    await prisma.passwordResetToken.update({
      where: { id: resetSessionId },
      data: { usedAt: new Date() },
    })

    // Reset mustChangePassword for students
    const student = await prisma.student.findUnique({
      where: { userId: resetToken.userId },
    })
    if (student) {
      await prisma.student.update({
        where: { id: student.id },
        data: { mustChangePassword: false },
      })
    }

    return NextResponse.json({
      success: true,
      message: "Password reset successfully",
    })
  } catch (error) {
    console.error("Password reset complete error:", error)
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "An error occurred" },
      },
      { status: 500 },
    )
  }
}
