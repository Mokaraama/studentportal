import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import crypto from "crypto"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { studentCode, phone, code } = body

    if (!studentCode || !phone || !code) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "MISSING_FIELDS", message: "All fields are required" },
        },
        { status: 400 },
      )
    }

    // Find student
    const student = await prisma.student.findUnique({
      where: { studentCode },
      include: { user: true },
    })

    if (!student || student.user.phone !== phone) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "INVALID_CREDENTIALS", message: "Invalid credentials" },
        },
        { status: 401 },
      )
    }

    // Verify code (in production, would validate SMS code)
    // For now, accept any 6-digit code as demo
    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "INVALID_CODE", message: "Invalid verification code" },
        },
        { status: 400 },
      )
    }

    // Generate reset session ID
    const resetSessionId = crypto.randomBytes(32).toString("hex")

    // Store reset session (you might want to use a session store or cache for this)
    // For now, we'll create a temporary entry
    const resetToken = await prisma.passwordResetToken.create({
      data: {
        userId: student.userId,
        tokenHash: resetSessionId,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000), // 30 minutes
      },
    })

    return NextResponse.json({
      success: true,
      data: { resetSessionId: resetToken.id },
      message: "Code verified",
    })
  } catch (error) {
    console.error("Password reset verify error:", error)
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "An error occurred" },
      },
      { status: 500 },
    )
  }
}
