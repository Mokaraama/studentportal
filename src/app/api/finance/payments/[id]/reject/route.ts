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
      select: {
        id: true,
        status: true,
        studentCode: true,
        amount: true,
        semester: true,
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
        { success: false, error: { code: "INVALID_STATE", message: "Only pending transactions can be rejected" } },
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
          { success: false, error: { code: "FORBIDDEN", message: "Only Finance admins can reject payments" } },
          { status: 403 },
        )
      }
    }

    // Update the transaction
    const updatedTransaction = await prisma.studentTransaction.update({
      where: { id },
      data: {
        status: PaymentStatus.FAILED,
        approvedByAdminId: req.user.userId,
        rejectionReason: body.note || "Payment rejected by finance admin",
      },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: req.user.userId,
        action: "REJECT_PAYMENT",
        targetType: "STUDENT_TRANSACTION",
        targetId: id,
        changes: { 
          before: { status: transaction.status }, 
          after: { status: PaymentStatus.FAILED }, 
          note: body.note || "Payment rejected" 
        },
      },
    })

    // Send notification to student
    await prisma.notification.create({
      data: {
        recipientStudentCode: transaction.studentCode,
        type: "FEE",
        title: "Payment Rejected",
        message: `Your payment of $${transaction.amount} for semester ${transaction.semester} has been rejected.`,
        createdByAdminId: req.user.userId,
      },
    })

    // Trigger real-time update for finance dashboard
    try {
      await pusher.trigger('finance-payments', 'payment-rejected', {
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
      data: updatedTransaction
    })
  } catch (error: unknown) {
    console.error('Reject payment error:', error)
    const err = error as { name?: string; message?: string }
    if (err?.name === "PrismaClientValidationError") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: err?.message || "Invalid request" } },
        { status: 400 },
      )
    }
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to reject payment" } },
      { status: 500 },
    )
  }
}, { roles: ["ADMIN", "SUPERADMIN"] as Role[] })
