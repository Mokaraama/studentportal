import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import crypto from "crypto"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { studentCode, phone } = body

    if (!studentCode || !phone) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "MISSING_FIELDS", message: "Student code and phone are required" },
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
      // Don't reveal if student exists for security
      return NextResponse.json({
        success: true,
        message: "If the details match our records, a code has been sent to your phone.",
      })
    }

    // Generate reset token and store it
    const resetToken = crypto.randomBytes(32).toString("hex")
    const tokenHash = crypto.createHash("sha256").update(resetToken).digest("hex")
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000) // 15 minutes

    await prisma.passwordResetToken.create({
      data: {
        userId: student.userId,
        tokenHash,
        expiresAt,
      },
    })

    // In production, send SMS with code. For now, just return success
    console.log(`[DEV] Password reset token for ${studentCode}: ${resetToken}`)

    return NextResponse.json({
      success: true,
      message: "If the details match our records, a code has been sent to your phone.",
    })
  } catch (error) {
    console.error("Password reset request error:", error)
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "An error occurred" },
      },
      { status: 500 },
    )
  }
}
