import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET() {
  try {
    const students = await prisma.student.findMany({
      select: {
        id: true,
        studentCode: true,
        userId: true,
        name: true,
        mustChangePassword: true,
        firstLogin: true,
        user: {
          select: {
            id: true,
            phone: true,
            email: true,
            role: true,
            isActive: true,
          }
        }
      },
      take: 10 // Limit to first 10 students
    })

    return NextResponse.json({
      success: true,
      data: students,
      count: students.length
    })
  } catch (error) {
    console.error("Debug students error:", error)
    return NextResponse.json(
      {
        success: false,
        error: { 
          code: "INTERNAL_ERROR", 
          message: "Failed to fetch students",
          details: error instanceof Error ? error.message : "Unknown error"
        },
      },
      { status: 500 },
    )
  }
}