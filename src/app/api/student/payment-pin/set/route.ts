import { NextResponse } from "next/server"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"

interface Body {
  pin: string
  confirmPin: string
}

export const POST = withAuth(async (req: AuthenticatedRequest) => {
  try {
    if (req.user.role !== "STUDENT" || !req.user.studentCode) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only students can set payment PIN" } },
        { status: 403 },
      )
    }

    const body = (await req.json()) as Body
    const { pin, confirmPin } = body

    if (!pin || !confirmPin) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "PIN and confirmation are required" } },
        { status: 400 },
      )
    }

    if (pin !== confirmPin) {
      return NextResponse.json(
        { success: false, error: { code: "PIN_MISMATCH", message: "PIN and confirmation do not match" } },
        { status: 400 },
      )
    }

    if (!/^[0-9]{4}$/.test(pin)) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_FORMAT", message: "PIN must be exactly 4 digits" } },
        { status: 400 },
      )
    }

    const hash = await bcrypt.hash(pin, 10)

    // Use direct assignment to avoid type issues
    await prisma.$executeRaw`
      UPDATE "Student" 
      SET "paymentPinHash" = ${hash}, "paymentPinUpdatedAt" = NOW()
      WHERE "studentCode" = ${req.user.studentCode}
    `

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to set payment PIN" } },
      { status: 500 },
    )
  }
}, { roles: ["STUDENT"] })
