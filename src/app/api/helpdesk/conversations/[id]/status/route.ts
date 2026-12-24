import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
// import prisma from "@/lib/prisma"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
// import { prisma } from "@/src/lib/prisma"

const updateStatusSchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]),
})

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await verifyToken(request)

    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
        { status: 401 },
      )
    }

    const body = await request.json()
    const { status } = updateStatusSchema.parse(body)

    const conversation = await prisma.helpdeskConversation.update({
      where: { id: params.id },
      data: {
        status,
        updatedAt: new Date(),
      },
      include: {
        student: {
          include: {
            user: { select: { phone: true } },
          },
        },
      },
    })

    const mapped = {
      id: conversation.id,
      subject: conversation.subject,
      status: conversation.status,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      student: conversation.student,
    }

    return NextResponse.json({ success: true, data: { conversation: mapped } })
  } catch (error) {
    console.error("Error updating conversation status:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}
