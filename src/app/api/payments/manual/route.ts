import { NextResponse } from "next/server"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { Role, DegreeType } from "@prisma/client"
import { resolveSemesterFee } from "@/lib/fees-config"
import { verifyStudentPaymentPin } from "@/lib/payments/pin"

type Body = {
  amount: number | string
  studentCode: string
  studentName?: string
  provider: "zaad" | "edahab" | "cash"
  providerRef?: string
  currency?: string
  semester: number
  payerPhone?: string
  pin?: string
}

export const POST = withAuth(async (req: AuthenticatedRequest) => {
  try {
    const body = (await req.json()) as Body
    const amountNumber = Number(body.amount)
    const provider = body.provider?.toLowerCase()

    if (!amountNumber || amountNumber <= 0) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "Amount must be positive" } },
        { status: 400 },
      )
    }

    if (!body.studentCode) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "studentCode is required" } },
        { status: 400 },
      )
    }

    if (!provider || !["zaad", "edahab", "cash"].includes(provider)) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "provider must be zaad, edahab or cash" } },
        { status: 400 },
      )
    }

    if (req.user.role === "STUDENT") {
      if (req.user.studentCode !== body.studentCode) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "You can only create payments for your own account" } },
          { status: 403 },
        )
      }

      if (!body.pin) {
        return NextResponse.json(
          { success: false, error: { code: "PIN_REQUIRED", message: "Payment PIN is required" } },
          { status: 400 },
        )
      }

      const pinCheck = await verifyStudentPaymentPin(body.studentCode, body.pin)
      if (!pinCheck.ok) {
        return NextResponse.json(
          { success: false, error: { code: pinCheck.code, message: pinCheck.message } },
          { status: 400 },
        )
      }
    }

    const student = await prisma.student.findUnique({ where: { studentCode: body.studentCode } })
    if (!student) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Student not found" } },
        { status: 404 },
      )
    }

    const amountCents = Math.round(amountNumber * 100)

    const existingSuccess = await prisma.payment.findMany({ where: { studentCode: body.studentCode, status: "success" } })
    const paidForSemester = existingSuccess.reduce((sum, p) => {
      const md = (p.metadata as { semester?: number } | null) || null
      return md?.semester === body.semester ? sum + (p.amount || 0) : sum
    }, 0)
    const fac = await prisma.faculty.findUnique({ where: { id: student.facultyId }, select: { name: true } })
    const semesterFee = resolveSemesterFee(student.degreeType || DegreeType.BACHELOR, fac?.name || "", body.semester)
    if (paidForSemester >= semesterFee) {
      return NextResponse.json(
        { success: false, error: { code: "SEMESTER_PAID", message: "This semester is already paid." } },
        { status: 400 },
      )
    }
    const remainingBefore = Math.max(0, semesterFee - paidForSemester)
    if (amountNumber > remainingBefore) {
      return NextResponse.json(
        { success: false, error: { code: "OVERPAY", message: "Amount exceeds remaining semester fee." } },
        { status: 400 },
      )
    }
    const methodEnum = body.provider
    const payment = await prisma.payment.create({
      data: {
        amount: amountNumber,
        amountCents,
        balance: remainingBefore,
        currency: (body.currency || "usd").toLowerCase(),
        method: methodEnum,
        status: "pending",
        providerRef: body.providerRef || null,
        metadata: { provider, semester: body.semester, payerPhone: body.payerPhone || null, txnRef: `TRX-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${Math.random().toString(36).slice(2,10)}` },
        studentCode: body.studentCode,
        studentName: body.studentName || student.name,
        createdByUserId: req.user.userId,
      },
    })

    return NextResponse.json({ success: true, data: payment })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to create manual payment" } },
      { status: 500 },
    )
  }
}, { roles: ["STUDENT", "ADMIN", "SUPERADMIN"] as Role[] })
