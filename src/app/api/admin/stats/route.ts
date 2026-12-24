import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET() {
  try {
    const totalStudents = await prisma.student.count()
    const activeStudents = await prisma.student.count({
      where: { isActive: true }
    })
    const resultsUploaded = await prisma.result.count()
    const pendingNotifications = await prisma.notification.count({
      where: { isRead: false }
    })

    return NextResponse.json({
      success: true,
      data: {
        totalStudents,
        activeStudents,
        resultsUploaded,
        pendingNotifications,
      }
    })
  } catch (error) {
    console.error("Stats fetch error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch stats" },
      { status: 500 }
    )
  }
}