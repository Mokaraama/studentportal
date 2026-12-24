import { NextResponse } from "next/server"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { Role, PaymentMethodType } from "@prisma/client"

// GET /api/student/payment-numbers - Get available payment numbers for students
export const GET = withAuth(async (req: AuthenticatedRequest) => {
  try {
    if (req.user.role !== "STUDENT") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only students can access payment numbers" } },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(req.url)
    const type = searchParams.get('type') as PaymentMethodType | null

    const where = { isActive: true }
    if (type) {
      Object.assign(where, { type })
    }

    const paymentNumbers = await prisma.studentPaymentMethod.findMany({
      where,
      select: {
        id: true,
        type: true,
        number: true,
        displayName: true,
        receiverName: true,
        description: true
      },
      orderBy: [
        { type: 'asc' },
        { displayName: 'asc' }
      ]
    })

    return NextResponse.json({ 
      success: true, 
      data: paymentNumbers 
    })
  } catch (error) {
    console.error('Get student payment numbers error:', error)
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch payment numbers" } },
      { status: 500 }
    )
  }
}, { roles: ["STUDENT"] as Role[] })