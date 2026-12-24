import { NextResponse } from "next/server"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"

type Body = { phoneNumber: string }

export const POST = withAuth(async (req: AuthenticatedRequest) => {
  try {
    if (req.user.role !== "STUDENT") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only students can setup phone" } },
        { status: 403 },
      )
    }
    const body = (await req.json()) as Body
    const raw = body?.phoneNumber || ""
    const normalized = raw.replace(/[+\s\-()]/g, "")
    if (!normalized) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "phoneNumber is required" } },
        { status: 400 },
      )
    }

    const student = await prisma.student.findUnique({ where: { studentCode: req.user.studentCode }, select: { studentCode: true } })
    if (!student) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Student not found" } },
        { status: 404 },
      )
    }

    const balance = await prisma.studentBalance.upsert({
      where: { studentCode: student.studentCode },
      create: { studentCode: student.studentCode, phoneNumber: normalized },
      update: { phoneNumber: normalized },
      select: { id: true, studentCode: true, phoneNumber: true, balance: true, createdAt: true, updatedAt: true },
    })

    return NextResponse.json({ success: true, data: balance })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}, { roles: ["STUDENT"] })