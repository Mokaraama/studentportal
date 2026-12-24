import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { z } from "zod"
import { prisma } from "@/lib/prisma"

const updatePrioritySchema = z.object({
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]),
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
    const { priority } = updatePrioritySchema.parse(body)

    const priorityMap = {
      "LOW": 1,
      "MEDIUM": 2,
      "HIGH": 3,
      "URGENT": 4
    }

    const conversation = await prisma.helpdeskConversation.update({
      where: { id: params.id },
      data: {
        priority: priorityMap[priority],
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
      priority: conversation.priority,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      student: conversation.student,
    }

    return NextResponse.json({ success: true, data: { conversation: mapped } })
  } catch (error) {
    console.error("Error updating conversation priority:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Internal server error" } },
      { status: 500 },
    )
  }
}