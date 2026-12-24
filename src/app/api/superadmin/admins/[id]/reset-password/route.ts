import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { hashPassword } from "@/lib/auth/password"

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const token = await verifyToken(request)
    if (!token || token.role !== "SUPERADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { newPassword } = body as { newPassword?: string }

    if (!newPassword) return NextResponse.json({ error: "Missing newPassword" }, { status: 400 })

    // Find admin profile
    const admin = await prisma.admin.findUnique({ where: { id: params.id } })
    if (!admin) return NextResponse.json({ error: "Admin not found" }, { status: 404 })

    // Update the associated user password
    const hashed = await hashPassword(newPassword)
    await prisma.user.update({ where: { id: admin.userId }, data: { passwordHash: hashed } })

    // Audit log
    try {
      await prisma.auditLog.create({ data: { userId: token.userId, action: "RESET_ADMIN_PASSWORD", targetType: "ADMIN", targetId: params.id } })
    } catch (err) {
      console.warn("Failed to create audit log for admin password reset", err)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error resetting admin password:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
