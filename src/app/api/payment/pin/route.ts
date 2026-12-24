import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { sendInfobipSms } from "@/lib/sms/infobip"

interface RequestBody {
  studentCode: string
  semester: number
}

export async function POST(req: NextRequest) {
  try {
    const { studentCode, semester } = (await req.json()) as RequestBody

    if (!studentCode || !semester) {
      return NextResponse.json(
        { success: false, error: { code: "MISSING_FIELDS", message: "studentCode and semester are required" } },
        { status: 400 },
      )
    }

    const student = await prisma.student.findUnique({
      where: { studentCode },
      include: { user: { select: { phone: true } } },
    })

    if (!student || !student.user?.phone) {
      return NextResponse.json(
        { success: false, error: { code: "NO_PHONE", message: "Student phone number not found" } },
        { status: 400 },
      )
    }

    // Invalidate previous unused PINs for this student/semester
    await prisma.paymentPin.updateMany({
      where: { studentCode, semester, isUsed: false },
      data: { isUsed: true },
    })

    const pin = Math.floor(100000 + Math.random() * 900000).toString()
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000) // 10 minutes

    await prisma.paymentPin.create({
      data: {
        studentCode,
        semester,
        code: pin,
        expiresAt,
      },
    })

    const text = `Your semester fee payment PIN is: ${pin}. It will expire in 10 minutes.`
    await sendInfobipSms(student.user.phone, text)

    return NextResponse.json({ success: true, data: { expiresAt } })
  } catch (error) {
    console.error("Payment PIN request error:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "An error occurred" } },
      { status: 500 },
    )
  }
}
