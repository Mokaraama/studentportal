import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = params
    const token = await verifyToken(request)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const notification = await prisma.notification.findUnique({ where: { id } })
    if (!notification) return NextResponse.json({ error: "Not found" }, { status: 404 })

    // If student, ensure they own it
    if (token.role === "STUDENT" && token.studentCode !== notification.recipientStudentCode) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await prisma.notification.update({ where: { id }, data: { isRead: true } })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error marking notification read:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
