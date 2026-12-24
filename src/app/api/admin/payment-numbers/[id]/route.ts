import { NextResponse } from "next/server"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { Role } from "@prisma/client"

// PATCH /api/admin/payment-numbers/[id] - Update payment number
export const PATCH = withAuth(async (req: AuthenticatedRequest, { params }: { params: { id: string } }) => {
  try {
    const id = params.id
    const body = await req.json()
    const { type, number, displayName, receiverName, description, isActive } = body

    // Check if payment number exists
    const existing = await prisma.studentPaymentMethod.findUnique({
      where: { id }
    })

    if (!existing) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Payment number not found" } },
        { status: 404 }
      )
    }

    // If type or number is being changed, check for duplicates
    if ((type && type !== existing.type) || (number && number !== existing.number)) {
      const newType = type || existing.type
      const newNumber = number || existing.number
      
      const duplicate = await prisma.studentPaymentMethod.findFirst({
        where: { 
          type: newType, 
          number: newNumber,
          NOT: { id: id }
        }
      })

      if (duplicate) {
        return NextResponse.json(
          { success: false, error: { code: "DUPLICATE", message: "Payment number already exists for this method" } },
          { status: 400 }
        )
      }
    }

    const updated = await prisma.studentPaymentMethod.update({
      where: { id },
      data: {
        type: type || existing.type,
        number: number || existing.number,
        displayName: displayName || existing.displayName,
        receiverName: receiverName !== undefined ? receiverName : existing.receiverName,
        description: description !== undefined ? description : existing.description,
        isActive: isActive !== undefined ? isActive : existing.isActive
      }
    })

    return NextResponse.json({ 
      success: true, 
      data: updated 
    })
  } catch (error) {
    console.error('Update payment number error:', error)
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to update payment number" } },
      { status: 500 }
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] as Role[] })

// DELETE /api/admin/payment-numbers/[id] - Delete payment number
export const DELETE = withAuth(async (req: AuthenticatedRequest, { params }: { params: { id: string } }) => {
  try {
    const id = params.id

    // Check if payment number exists
    const existing = await prisma.studentPaymentMethod.findUnique({
      where: { id }
    })

    if (!existing) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Payment number not found" } },
        { status: 404 }
      )
    }

    // Check if payment number is being used in transactions
    const transactionCount = await prisma.studentTransaction.count({
      where: { paymentMethodId: id }
    })

    if (transactionCount > 0) {
      return NextResponse.json(
        { success: false, error: { code: "IN_USE", message: "Cannot delete payment number that is being used in transactions" } },
        { status: 400 }
      )
    }

    await prisma.studentPaymentMethod.delete({
      where: { id }
    })

    return NextResponse.json({ 
      success: true, 
      message: "Payment number deleted successfully" 
    })
  } catch (error) {
    console.error('Delete payment number error:', error)
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to delete payment number" } },
      { status: 500 }
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] as Role[] })