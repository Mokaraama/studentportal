import { NextResponse } from "next/server"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { Role, PaymentStatus } from "@prisma/client"
import { pusher } from "@/lib/pusher"

export const PATCH = withAuth(async (req: AuthenticatedRequest, { params }: { params: { id: string } }) => {
  try {
    const url = new URL(req.url)
    const seg = url.pathname.split("/")
    const idSeg = seg.length >= 2 ? seg[seg.length - 2] : undefined
    const id = (params?.id ?? idSeg) as string
    if (!id || id === "undefined" || id === "null") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Missing transaction id in URL" } },
        { status: 400 },
      )
    }
    const body = await req.json().catch(() => ({})) as { note?: string }

    // Find the transaction
    const transaction = await prisma.studentTransaction.findUnique({
      where: { id },
      include: {
        student: {
          select: {
            studentCode: true,
            name: true,
            currentSemester: true,
            degreeType: true,
          }
        }
      }
    })

    if (!transaction) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Transaction not found" } },
        { status: 404 },
      )
    }

    if (transaction.status !== PaymentStatus.PENDING) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATE", message: "Only pending transactions can be approved" } },
        { status: 400 },
      )
    }

    // Check if user is finance admin or superadmin
    if (req.user.role === "ADMIN") {
      const admin = await prisma.admin.findUnique({ 
        where: { userId: req.user.userId }, 
        select: { section: true } 
      })
      if (!admin || admin.section?.toLowerCase() !== "finance") {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Only Finance admins can approve payments" } },
          { status: 403 },
        )
      }
    }

    // Calculate and persist new balance atomically
    const updatedTransaction = await prisma.$transaction(async (tx) => {
      const existingBalance = await tx.studentBalance.findFirst({
        where: { studentCode: transaction.studentCode },
        select: { id: true, balance: true }
      })
      const currentBalance = existingBalance?.balance || 0
      const newBalance = Math.max(0, currentBalance - transaction.amount)

      const upd = await tx.studentTransaction.update({
        where: { id },
        data: {
          status: PaymentStatus.APPROVED,
          approvedByAdminId: req.user.userId,
          approvedAt: new Date(),
          balance: newBalance,
        },
      })

      if (existingBalance) {
        await tx.studentBalance.update({
          where: { id: existingBalance.id },
          data: { balance: newBalance }
        })
      } else {
        await tx.studentBalance.create({
          data: {
            studentCode: transaction.studentCode,
            balance: newBalance,
          }
        })
      }

      return upd
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: req.user.userId,
        action: "APPROVE_PAYMENT",
        targetType: "STUDENT_TRANSACTION",
        targetId: id,
        changes: { 
          before: { status: transaction.status }, 
          after: { status: PaymentStatus.APPROVED }, 
          note: body.note || null 
        },
      },
    })

    // Send notification to student
    await prisma.notification.create({
      data: {
        recipientStudentCode: transaction.studentCode,
        type: "FEE",
        title: "Payment Approved",
        message: `Your payment of $${transaction.amount} for semester ${transaction.semester} has been approved.`,
        createdByAdminId: req.user.userId,
      },
    })

    // Trigger real-time update for finance dashboard
    try {
      await pusher.trigger('finance-payments', 'payment-approved', {
        transactionId: id,
        studentCode: transaction.studentCode,
        semester: transaction.semester,
        amount: transaction.amount,
        timestamp: new Date().toISOString()
      })
    } catch (pusherError) {
      console.error('Pusher trigger error:', pusherError)
    }

    return NextResponse.json({ 
      success: true, 
      data: updatedTransaction,
      balance: updatedTransaction.balance
    })
  } catch (error: unknown) {
    const err = error as { name?: string; message?: string }
    const name = err?.name
    const msg = err?.message
    if (name === "PrismaClientValidationError") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: msg || "Invalid request" } },
        { status: 400 },
      )
    }
    console.error('Approve payment error:', error)
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to approve payment" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] as Role[] })
