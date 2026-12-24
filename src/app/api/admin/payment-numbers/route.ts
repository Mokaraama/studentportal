import { NextResponse } from "next/server"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { Role, PaymentMethodType } from "@prisma/client"

// GET /api/admin/payment-numbers - Get all payment numbers
export const GET = withAuth(async (req: AuthenticatedRequest) => {
  try {
    const { searchParams } = new URL(req.url)
    const type = searchParams.get('type') as PaymentMethodType | null
    const activeOnly = searchParams.get('active') === 'true'

    const where = type ? { type } : {}
    if (activeOnly) {
      Object.assign(where, { isActive: true })
    }

    const paymentNumbers = await prisma.studentPaymentMethod.findMany({
      where,
      orderBy: [
        { type: 'asc' },
        { isActive: 'desc' },
        { createdAt: 'desc' }
      ]
    })

    return NextResponse.json({ 
      success: true, 
      data: paymentNumbers 
    })
  } catch (error) {
    console.error('Get payment numbers error:', error)
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch payment numbers" } },
      { status: 500 }
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] as Role[] })

// POST /api/admin/payment-numbers - Create new payment number
export const POST = withAuth(async (req: AuthenticatedRequest) => {
  try {
    const body = await req.json()
    const { type, number, displayName, receiverName = "The Unity University", description, isActive = true } = body

    if (!type || !number || !displayName) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "Type, number, and display name are required" } },
        { status: 400 }
      )
    }

    // Validate payment method type
    const validTypes = Object.values(PaymentMethodType)
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "Invalid payment method type" } },
        { status: 400 }
      )
    }

    // Check for duplicate
    const existing = await prisma.studentPaymentMethod.findUnique({
      where: { type_number: { type, number } }
    })

    if (existing) {
      return NextResponse.json(
        { success: false, error: { code: "DUPLICATE", message: "Payment number already exists for this method" } },
        { status: 400 }
      )
    }

    const paymentNumber = await prisma.studentPaymentMethod.create({
      data: {
        type,
        number,
        displayName,
        receiverName,
        description,
        isActive
      }
    })

    return NextResponse.json({ 
      success: true, 
      data: paymentNumber 
    })
  } catch (error) {
    console.error('Create payment number error:', error)
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to create payment number" } },
      { status: 500 }
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] as Role[] })