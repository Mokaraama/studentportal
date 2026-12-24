import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const faculty = await prisma.faculty.findUnique({ where: { id: params.id } })
    if (!faculty) return NextResponse.json({ error: "Not found" }, { status: 404 })
    return NextResponse.json({ success: true, data: faculty })
  } catch (error) {
    console.error("Error fetching faculty:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const token = await verifyToken(request)
    if (!token || token.role !== "SUPERADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json()
    const { name, displayName } = body as { name?: string; displayName?: string }

    const updated = await prisma.faculty.update({ where: { id: params.id }, data: { name, displayName } })

    try {
      await prisma.auditLog.create({ data: { userId: token.userId, action: "UPDATE_FACULTY", targetType: "FACULTY", targetId: params.id } })
    } catch (err) {
      console.warn("Failed to create audit log for faculty update", err)
    }

    return NextResponse.json({ success: true, data: updated })
  } catch (error) {
    console.error("Error updating faculty:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const token = await verifyToken(request)
    if (!token || token.role !== "SUPERADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    await prisma.faculty.delete({ where: { id: params.id } })

    try {
      await prisma.auditLog.create({ data: { userId: token.userId, action: "DELETE_FACULTY", targetType: "FACULTY", targetId: params.id } })
    } catch (err) {
      console.warn("Failed to create audit log for faculty delete", err)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting faculty:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
