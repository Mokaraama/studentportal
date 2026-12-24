import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"

export async function POST(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Invalid token" } },
        { status: 401 }
      )
    }

    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only admins can mark helpdesk messages as read" } },
        { status: 403 }
      )
    }

    // Resolve admin id for ADMIN role
    let adminId: string | undefined
    if (user.role === "ADMIN") {
      const admin = await prisma.admin.findUnique({
        where: { userId: user.userId },
        select: { id: true },
      })
      if (!admin) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "Admin profile not found" } },
          { status: 404 }
        )
      }
      adminId = admin.id
    }

    // Mark all unread student messages for this admin's active conversations as SEEN
    const result = await prisma.helpdeskMessage.updateMany({
      where: {
        status: { in: ["SENT", "DELIVERED"] },
        sender: { role: "STUDENT" },
        conversation: {
          isActive: true,
          ...(adminId ? { assignedAdminId: adminId } : {}),
        },
      },
      data: {
        status: "SEEN",
        seenAt: new Date(),
      },
    })

    return NextResponse.json({
      success: true,
      data: { updatedCount: result.count },
    })
  } catch (error) {
    console.error("Error marking helpdesk messages as read:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to mark messages as read" } },
      { status: 500 }
    )
  }
}
