import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"

// Timeout helper to prevent hanging queries
const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> => {
  return new Promise((resolve, reject) => {
    let timeoutId: NodeJS.Timeout | null = null
    let settled = false

    const cleanup = () => {
      if (timeoutId) {
        clearTimeout(timeoutId)
        timeoutId = null
      }
    }

    timeoutId = setTimeout(() => {
      if (!settled) {
        settled = true
        cleanup()
        reject(new Error(`Operation timed out after ${ms}ms`))
      }
    }, ms)

    promise.then(
      (result) => {
        if (!settled) {
          settled = true
          cleanup()
          resolve(result)
        }
      },
      (error) => {
        if (!settled) {
          settled = true
          cleanup()
          reject(error)
        }
      }
    )
  })
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ studentCode: string }> }) {
  try {
    const { studentCode } = await params
    const token = await withTimeout(verifyToken(request), 5000)
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    // Allow students to fetch their own notifications, or admins/superadmins
    if (token.role === "STUDENT" && token.studentCode !== studentCode) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Fetch notifications with timeout - limit to prevent large queries
    const notifications = await withTimeout(
      prisma.notification.findMany({
        where: { recipientStudentCode: studentCode },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          type: true,
          title: true,
          message: true,
          isRead: true,
          createdAt: true,
          data: true,
          createdBy: {
            select: {
              id: true,
              email: true,
              admin: { select: { name: true } },
            },
          },
        },
        take: 200,
      }),
      10000
    )

    return NextResponse.json({ success: true, data: notifications })
  } catch (error) {
    console.error("Error fetching notifications:", error)
    
    if (error instanceof Error && error.message.includes("timed out")) {
      return NextResponse.json(
        { error: "Request timeout. Please try again.", code: "TIMEOUT_ERROR" },
        { status: 504 }
      )
    }
    if (error instanceof Error && error.message.includes("Invalid token")) {
      return NextResponse.json({ error: "Unauthorized: Invalid token", code: "AUTH_ERROR" }, { status: 401 });
    }
    
    return NextResponse.json(
      { error: "Failed to fetch notifications", code: "INTERNAL_ERROR" },
      { status: 500 }
    )
  }
}
