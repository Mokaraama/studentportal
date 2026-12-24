import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { z } from "zod"
import { hashPassword } from "@/lib/auth/password"

const verifySchema = z.object({
  action: z.literal("verify"),
  studentCode: z.string().min(1),
  phone: z.string().min(1),
})

const resetSchema = z.object({
  action: z.literal("reset"),
  studentCode: z.string().min(1),
  phone: z.string().min(1),
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
})

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const action = body.action

    if (action === "verify") {
      const result = verifySchema.safeParse(body)
      if (!result.success) {
         return NextResponse.json({ success: false, error: "Invalid input" }, { status: 400 })
      }
      const { studentCode, phone } = result.data
      
      const student = await prisma.student.findUnique({
        where: { studentCode },
        include: { user: true },
      })

      if (!student || !student.user || student.user.phone !== phone) {
        return NextResponse.json(
          { success: false, error: "Invalid Student Card Number or Phone Number." },
          { status: 400 }
        )
      }

      return NextResponse.json({ success: true })
    } 
    
    if (action === "reset") {
      const result = resetSchema.safeParse(body)
      if (!result.success) {
         return NextResponse.json({ success: false, error: result.error.errors[0].message }, { status: 400 })
      }
      const { studentCode, phone, newPassword } = result.data

      const student = await prisma.student.findUnique({
        where: { studentCode },
        include: { user: true },
      })

      if (!student || !student.user || student.user.phone !== phone) {
        return NextResponse.json(
          { success: false, error: "Invalid Student Card Number or Phone Number." },
          { status: 400 }
        )
      }

      const hashedPassword = await hashPassword(newPassword)

      await prisma.user.update({
        where: { id: student.userId },
        data: { passwordHash: hashedPassword },
      })
      
      // Also update student to not require password change if that was set
      await prisma.student.update({
        where: { id: student.id },
        data: { mustChangePassword: false },
      })

      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 })

  } catch (error) {
    console.error("Password reset error:", error)
    return NextResponse.json(
      { success: false, error: "An error occurred during password reset." },
      { status: 500 }
    )
  }
}
