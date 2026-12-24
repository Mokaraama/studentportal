import { NextResponse, NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"

export async function GET(request: NextRequest) {
  try {
    // Verify token; allow STUDENT, ADMIN, SUPERADMIN
    const user = await verifyToken(request)
    if (!user || !["STUDENT", "ADMIN", "SUPERADMIN"].includes(user.role)) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
        { status: 401 }
      )
    }

    const admins = await prisma.admin.findMany({
      where: { user: { role: "ADMIN", isActive: true } },
      select: { id: true, name: true, user: { select: { email: true } } }
    })

    const data = admins.map(a => ({ id: a.id, name: a.name, email: a.user?.email ?? "" }))
    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error("Failed to fetch admin emails:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to fetch admin emails" } },
      { status: 500 }
    )
  }
}