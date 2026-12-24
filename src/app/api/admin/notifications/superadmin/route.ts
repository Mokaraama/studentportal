import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"

// GET: Fetch notifications from SUPERADMIN to this admin, filter by read/unread
export async function GET(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
        { status: 401 }
      )
    }
    const { searchParams } = new URL(request.url)
    const isReadParam = searchParams.get("isRead")
    const isRead = isReadParam === null ? undefined : isReadParam === "true"
    // Find admin id
    const admin = await prisma.admin.findUnique({ where: { userId: user.id } })
    if (!admin) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Admin not found" } },
        { status: 404 }
      )
    }
    // Find superadmin user ids
    const superadmins = await prisma.user.findMany({ where: { role: "SUPERADMIN" }, select: { id: true } })
    const superadminIds = superadmins.map(sa => sa.id)
    // Query notifications
    const where: import('@prisma/client').Prisma.AdminNotificationWhereInput = {
      recipientAdminId: admin.id,
      createdByUserId: { in: superadminIds },
      ...(isRead !== undefined ? { isRead } : {})
    }
    const notifications = await prisma.adminNotification.findMany({
      where,
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({
      success: true,
      data: { notifications },
    })
  } catch (error) {
    console.error("GET /api/admin/notifications/superadmin error:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      { status: 500 }
    )
  }
}

// PATCH: Mark notifications as read
export async function PATCH(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
        { status: 401 }
      )
    }
    const body = await request.json()
    const { ids } = body as { ids: string[] }
    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "No notification IDs provided" } },
        { status: 400 }
      )
    }
    // Find admin id
    const admin = await prisma.admin.findUnique({ where: { userId: user.id } })
    if (!admin) {
      return NextResponse.json({ error: "Admin not found" }, { status: 404 })
    }
    // Update notifications
    const result = await prisma.adminNotification.updateMany({
      where: {
        id: { in: ids },
        recipientAdminId: admin.id,
      },
      data: { isRead: true },
    })
    return NextResponse.json({ success: true, updated: result.count })
  } catch (error) {
    console.error("PATCH /api/admin/notifications/superadmin error:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      { status: 500 }
    )
  }
}
