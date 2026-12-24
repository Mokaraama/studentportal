import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const admin = await prisma.admin.findUnique({ where: { id: params.id }, include: { user: { select: { email: true } }, faculty: true } })
    if (!admin) return NextResponse.json({ error: "Not found" }, { status: 404 })
    return NextResponse.json({ success: true, data: admin })
  } catch (error) {
    console.error("Error fetching admin:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const token = await verifyToken(request)
    if (!token || token.role !== "SUPERADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { name, facultyId, departmentId, role, email, section, status, phone } = body as { name?: string; facultyId?: string; departmentId?: string; role?: "ADMIN" | "SUPERADMIN"; email?: string; section?: string; status?: string; phone?: string }

    // If email provided, ensure it is not taken by a different user
    if (email) {
      const existing = await prisma.user.findUnique({ where: { email } })
      if (existing) {
        // Find admin to compare userId
        const currentAdmin = await prisma.admin.findUnique({ where: { id: params.id } })
        if (!currentAdmin || existing.id !== currentAdmin.userId) {
          return NextResponse.json({ error: "Email already in use" }, { status: 400 })
        }
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const admin = await tx.admin.update({ where: { id: params.id }, data: { name, facultyId, departmentId, section, status } })
      const userUpdates: { role?: "ADMIN" | "SUPERADMIN"; email?: string; isActive?: boolean; phone?: string | null } = {}
      if (role === "ADMIN" || role === "SUPERADMIN") userUpdates.role = role
      if (email) userUpdates.email = email
      if (typeof status === "string") userUpdates.isActive = status !== "inactive"
      if (typeof phone === "string") userUpdates.phone = phone
      if (Object.keys(userUpdates).length > 0) {
        await tx.user.update({ where: { id: admin.userId }, data: userUpdates })
      }
      return admin
    })

    try {
      await prisma.auditLog.create({ data: { userId: token.userId, action: "UPDATE_ADMIN", targetType: "ADMIN", targetId: params.id } })
    } catch (err) {
      console.warn("Failed to create audit log for admin update", err)
    }

    return NextResponse.json({ success: true, data: result })
  } catch (error) {
    console.error("Error updating admin:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const token = await verifyToken(request)
    if (!token || token.role !== "SUPERADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    // Delete admin and associated user in transaction
    await prisma.$transaction(async (tx) => {
      const admin = await tx.admin.findUnique({ where: { id: params.id } })
      if (!admin) throw new Error("Not found")
      await tx.admin.delete({ where: { id: params.id } })
      await tx.user.delete({ where: { id: admin.userId } })
    })

    try {
      await prisma.auditLog.create({ data: { userId: token.userId, action: "DELETE_ADMIN", targetType: "ADMIN", targetId: params.id } })
    } catch (err) {
      console.warn("Failed to create audit log for admin delete", err)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting admin:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
