import { NextResponse } from "next/server"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { pusher } from "@/lib/pusher"
import type { Prisma } from "@prisma/client"
import { PaymentMethodType, $Enums } from "@prisma/client"
import { verifyStudentPaymentPin } from "@/lib/payments/pin"

type Body = { 
  amount: number; 
  semester: number; 
  method: "stripe" | "zaad" | "edahab" | "cash";
  paymentMethodId?: string;
  methodType?: "zaad" | "edahab" | "account";
  pin?: string;
}

export const POST = withAuth(async (req: AuthenticatedRequest) => {
  try {
    if (req.user.role !== "STUDENT") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only students can pay" } },
        { status: 403 },
      )
    }
    const body = (await req.json()) as Body

    const amount = Number(body?.amount || 0)
    if (!amount || amount <= 0) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "Amount must be positive" } },
        { status: 400 },
      )
    }
    const semester = Number(body?.semester || 0)

    if (!semester) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "semester is required" } },
        { status: 400 },
      )
    }

    if (!req.user.studentCode) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "Missing student code" } },
        { status: 400 },
      )
    }

    // Require and verify permanent payment PIN for all student payments
    if (!body.pin) {
      return NextResponse.json(
        { success: false, error: { code: "PIN_REQUIRED", message: "Payment PIN is required" } },
        { status: 400 },
      )
    }

    // Enforce 4-digit numeric PIN
    if (!/^\d{4}$/.test(body.pin)) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_PIN_FORMAT", message: "PIN must be exactly 4 digits" } },
        { status: 400 },
      )
    }

    const pinCheck = await verifyStudentPaymentPin(req.user.studentCode, body.pin)
    if (!pinCheck.ok) {
      return NextResponse.json(
        { success: false, error: { code: pinCheck.code, message: pinCheck.message } },
        { status: 400 },
      )
    }

    // Validate official payment number for manual payment methods
    if (body.method !== "stripe") {
      if (!body.paymentMethodId || !body.methodType) {
        return NextResponse.json(
          { success: false, error: { code: "BAD_REQUEST", message: "Official payment number is required for manual payments" } },
          { status: 400 },
        )
      }

      // Accept both uppercase and lowercase method types
      const methodTypeMap = {
        "ZAAD": "ZAAD",
        "zaad": "ZAAD",
        "E_DAHAB": "E_DAHAB", 
        "edahab": "E_DAHAB",
        "ACCOUNT": "ACCOUNT",
        "account": "ACCOUNT"
      } as const
      
      const prismaMethodType = methodTypeMap[body.methodType as keyof typeof methodTypeMap]
      
      if (!prismaMethodType) {
        return NextResponse.json(
          { success: false, error: { code: "BAD_REQUEST", message: "Invalid payment method type" } },
          { status: 400 },
        )
      }

      const expectedByMethod = {
        zaad: "ZAAD",
        edahab: "E_DAHAB",
        cash: "ACCOUNT",
      } as const
      const expected = expectedByMethod[body.method]
      if (expected && prismaMethodType !== expected) {
        return NextResponse.json(
          { success: false, error: { code: "BAD_REQUEST", message: "Payment method and number type do not match" } },
          { status: 400 },
        )
      }

      // Verify the payment number exists and is active
      const officialPaymentNumber = await prisma.studentPaymentMethod.findFirst({
        where: {
          id: body.paymentMethodId,
          type: prismaMethodType as "ACCOUNT" | "ZAAD" | "E_DAHAB" | "MERCHANT",
          isActive: true
        }
      })

      if (!officialPaymentNumber) {
        return NextResponse.json(
          { success: false, error: { code: "INVALID_PAYMENT_NUMBER", message: "Invalid or inactive payment number" } },
          { status: 400 },
        )
      }
    }

    const bal = await prisma.studentBalance.findUnique({ where: { studentCode: req.user.studentCode } })
    if (!bal) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Balance not initialized" } },
        { status: 404 },
      )
    }

    const student = await prisma.student.findUnique({ where: { studentCode: req.user.studentCode }, select: { degreeType: true } })
    if (!student) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Student not found" } },
        { status: 404 },
      )
    }
    const maxSemester = student.degreeType === $Enums.DegreeType.BACHELOR ? 9 : 5
    if (semester < 1 || semester > maxSemester) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "Invalid semester for degree type" } },
        { status: 400 },
      )
    }
    if (amount > bal.balance) {
      return NextResponse.json(
        { success: false, error: { code: "OVERPAY", message: "Amount exceeds available balance" } },
        { status: 400 },
      )
    }

    // Check if student already has an approved payment for this semester
    const existingPayment = await prisma.studentTransaction.findFirst({
      where: {
        studentCode: req.user.studentCode,
        semester: semester,
        status: "APPROVED"
      }
    })

    if (existingPayment) {
      return NextResponse.json(
        { success: false, error: { code: "DUPLICATE_PAYMENT", message: "You have already paid for this semester" } },
        { status: 400 },
      )
    }

    // Prepare transaction data
    const transactionData: Prisma.StudentTransactionCreateInput = {
      student: { connect: { studentCode: req.user.studentCode } },
      semester,
      academicYear: new Date().getFullYear(),
      amount,
      balance: bal.balance,
      status: "PENDING",
      type: "PAYMENT",
      methodDisplayName: body.method,
      studentBalance: { connect: { id: bal.id } },
    }

    // Add payment method details for manual payments
    if (body.method !== "stripe" && body.paymentMethodId) {
      const officialPaymentNumber = await prisma.studentPaymentMethod.findUnique({
        where: { id: body.paymentMethodId }
      })
      
      if (officialPaymentNumber) {
        transactionData.paymentMethod = { connect: { id: body.paymentMethodId } }
        transactionData.methodType = body.methodType as PaymentMethodType
        transactionData.methodNumber = officialPaymentNumber.number
      }
    }

    // Deduct amount from student balance and create transaction atomically
    const [updatedBal, txn] = await prisma.$transaction([
      prisma.studentBalance.update({
        where: { id: bal.id },
        data: { balance: { decrement: amount } },
        select: { balance: true }
      }),
      prisma.studentTransaction.create({
        data: { ...transactionData, balance: bal.balance - amount },
        select: { id: true, amount: true, balance: true, status: true, semester: true, createdAt: true, paymentMethodId: true, methodType: true, methodNumber: true, methodDisplayName: true },
      })
    ])

    // Trigger real-time update for finance dashboard
    try {
      await pusher.trigger('finance-payments', 'payment-created', {
        transactionId: txn.id,
        studentCode: req.user.studentCode,
        semester: semester,
        amount: amount,
        timestamp: new Date().toISOString()
      })
    } catch (pusherError) {
      console.error('Pusher trigger error:', pusherError)
    }

    return NextResponse.json({ 
      success: true, 
      data: { 
        transaction: txn, 
        currentBalance: updatedBal.balance,
        paymentMethod: body.method !== "stripe" && txn.paymentMethodId ? {
          id: txn.paymentMethodId,
          type: txn.methodType,
          number: txn.methodNumber,
          displayName: txn.methodDisplayName
        } : null
      } 
    })
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}, { roles: ["STUDENT"] })