import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"
import { type NotificationType, type Prisma } from "@prisma/client"

export async function POST(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user || user.role !== "SUPERADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { type, title, message, adminEmails, data } = body as {
      type: string
      title: string
      message: string
      adminEmails: string[]
      data?: Prisma.InputJsonValue
    }

    if (!type || !title || !message || !Array.isArray(adminEmails) || adminEmails.length === 0) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    const validTypes = new Set(["RESULT", "FEE", "EVENT", "GENERAL", "ALERT"])
    if (!validTypes.has(type)) {
      return NextResponse.json({ error: "Invalid notification type" }, { status: 400 })
    }

    // Resolve admin emails -> Admin ids
    const users = await prisma.user.findMany({
      where: { email: { in: adminEmails }, role: "ADMIN" },
      include: { admin: true },
    })
    const recipients = users.filter(u => u.admin).map(u => u.admin!.id)

    if (recipients.length === 0) {
      return NextResponse.json({ error: "No matching admin recipients found" }, { status: 404 })
    }

    const now = new Date()
  await prisma.adminNotification.createMany({
  data: recipients.map(adminId => ({
    recipientAdminId: adminId,
    type: type as NotificationType,
    title,
    message,
    data: (data ?? null) as Prisma.InputJsonValue, // Type assertion
    createdByUserId: user.userId,
    createdAt: now,
  })),
})

    return NextResponse.json({ success: true, count: recipients.length })
  } catch (error) {
    console.error("Error creating admin notifications:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}