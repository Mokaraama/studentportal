import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"

export async function GET(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } }, { status: 401 })
    }

    // Find the admin record for this user
    const admin = await prisma.admin.findUnique({ where: { userId: user.id } })
    if (!admin) {
      return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Admin not found" } }, { status: 404 })
    }

    // Count unread admin notifications for this admin
    const count = await prisma.adminNotification.count({
      where: {
        recipientAdminId: admin.id,
        isRead: false,
      },
    })

    return NextResponse.json({ success: true, data: { count } })
  } catch (error) {
    console.error("admin/notifications/unread-count error:", error)
    return NextResponse.json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Internal server error" } }, { status: 500 })
  }
}
