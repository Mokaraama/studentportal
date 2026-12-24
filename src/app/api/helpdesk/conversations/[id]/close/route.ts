import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { z } from "zod"
import { prisma } from "@/lib/prisma"

const closeConversationSchema = z.object({
  closingRemark: z.string().optional(),
})

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await verifyToken(request)

    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
        { status: 401 },
      )
    }

    const { id } = params
    const body = await request.json()
    closeConversationSchema.parse(body)

    const conversation = await prisma.helpdeskConversation.findUnique({
      where: { id },
    })

    if (!conversation) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Conversation not found" } },
        { status: 404 },
      )
    }

    const updatedConversation = await prisma.helpdeskConversation.update({
      where: { id },
      data: {
        status: "CLOSED",
      },
    })

    return NextResponse.json({ success: true, data: updatedConversation })
  } catch (error) {
    console.error("Failed to close conversation:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Failed to close conversation" } },
      { status: 500 },
    )
  }
}