import { type NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { hashPassword } from "@/lib/auth/password"
import crypto from "crypto"
import { Student } from "@prisma/client"

const resetSchema = z.object({
  userId: z.string().optional(),
  studentCode: z.string().optional(),
  email: z.string().optional(),
  newPassword: z.string().optional(),
})

interface UserWithStudent {
  id: string
  email: string | null
  passwordHash: string
  role: string
  isActive: boolean
  createdAt: Date
  updatedAt: Date
  student?: Student | null
}

export async function POST(request: NextRequest) {
  try {
    const requester = await verifyToken(request)

    if (!requester || (requester.role !== "ADMIN" && requester.role !== "SUPERADMIN")) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
        { status: 401 },
      )
    }

    const body = await request.json()
    const data = resetSchema.parse(body)

    if (!data.userId && !data.studentCode && !data.email) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "Provide userId, studentCode, or email" } },
        { status: 400 },
      )
    }

    // Find target user
    let targetUser: UserWithStudent | null = null

    if (data.userId) {
      targetUser = await prisma.user.findUnique({ where: { id: data.userId }, include: { student: true } })
    } else if (data.email) {
      targetUser = await prisma.user.findUnique({ where: { email: data.email }, include: { student: true } })
    } else if (data.studentCode) {
      const student = await prisma.student.findUnique({ where: { studentCode: data.studentCode } })
      if (student) {
        targetUser = await prisma.user.findUnique({ where: { id: student.userId }, include: { student: true } })
      }
    }

    if (!targetUser) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Target user not found" } },
        { status: 404 },
      )
    }

    // Faculty/semester restrictions intentionally removed - admins can reset any student's password if the student exists

    // Generate new password if not provided
    let newPassword = data.newPassword
    if (!newPassword) {
      newPassword = crypto.randomBytes(8).toString("hex") // 16 chars
    }

    const hashed = await hashPassword(newPassword)
    const targetUserIdFinal = targetUser.id

    await prisma.user.update({ where: { id: targetUserIdFinal }, data: { passwordHash: hashed } })

    // If the user has a student profile, mark mustChangePassword true
    const student = await prisma.student.findUnique({ where: { userId: targetUserIdFinal } })
    if (student) {
      await prisma.student.update({ where: { studentCode: student.studentCode }, data: { mustChangePassword: true } })
    }

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: requester.id,
        action: "RESET_PASSWORD",
        targetType: "USER",
        targetId: targetUserIdFinal,
        changes: { resetBy: requester.userId, timestamp: new Date().toISOString() },
      },
    })

    return NextResponse.json({ success: true, data: { userId: targetUserIdFinal, newPassword } })
  } catch (error) {
    console.error("Error resetting password:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}
