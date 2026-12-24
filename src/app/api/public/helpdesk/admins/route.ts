import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET() {
  try {
    const admins = await prisma.admin.findMany({
      where: {
        user: {
          isActive: true,
          role: "ADMIN",
        },
      },
      select: {
        id: true,
        name: true,
        user: {
          select: {
            email: true,
          },
        },
      },
      orderBy: { name: "asc" },
    })

    const data = admins.map((admin) => ({
      id: admin.id,
      name: admin.name,
      email: admin.user?.email ?? null,
    }))

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error("[PUBLIC] Get helpdesk admins error:", error)
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to load admins" },
      },
      { status: 500 },
    )
  }
}
