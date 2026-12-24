import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"

const passwordResetRequestSchema = z.object({
  fullName: z.string().min(1).max(200),
  facultyId: z.string().min(1),
  semester: z.string().min(1).max(10),
  shiftDepartment: z.string().min(1).max(100),
  degreeType: z.enum(["BACHELOR", "MASTER"]),
  phone: z.string().min(3).max(30),
  adminId: z.string().min(1),
  desiredPassword: z
    .string()
    .regex(/^\d{6}$/, { message: "Desired password must be exactly 6 digits" }),
  additionalInfo: z.string().max(1000).optional(),
})

export async function POST(req: NextRequest) {
  try {
    const json = await req.json()
    const data = passwordResetRequestSchema.parse(json)

    const [admin, faculty] = await Promise.all([
      prisma.admin.findUnique({
        where: { id: data.adminId },
        select: {
          id: true,
          name: true,
        },
      }),
      prisma.faculty.findUnique({
        where: { id: data.facultyId },
        select: {
          id: true,
          name: true,
          displayName: true,
        },
      }),
    ])

    if (!admin) {
      return NextResponse.json(
        { success: false, error: { code: "ADMIN_NOT_FOUND", message: "Selected admin not found" } },
        { status: 404 },
      )
    }

    const facultyLabel = faculty?.displayName || faculty?.name || "Unknown faculty"

    const message = [
      `Name: ${data.fullName}`,
      `Phone: ${data.phone}`,
      `Faculty: ${facultyLabel}`,
      `Semester: ${data.semester}`,
      `Shift / Department: ${data.shiftDepartment}`,
      `Degree type: ${data.degreeType}`,
      `Desired password (6 digits): ${data.desiredPassword}`,
      data.additionalInfo ? `Additional info: ${data.additionalInfo}` : null,
    ]
      .filter(Boolean)
      .join("\n")

    // Also create a helpdesk conversation assigned to the selected admin so it appears in Admin Helpdesk
    try {
      const studentUser = await prisma.user.findFirst({
        where: { role: "STUDENT", phone: data.phone },
        select: { id: true, student: { select: { studentCode: true } } }
      })

      if (studentUser?.student?.studentCode) {
        await prisma.helpdeskConversation.create({
          data: {
            studentCode: studentUser.student.studentCode,
            subject: `Password reset request (${studentUser.student.studentCode})`,
            status: "OPEN",
            departmentType: "IT",
            requestType: "TECHNICAL_SUPPORT",
            priority: 2,
            isActive: true,
            lastMessageText: message,
            assignedAdminId: admin.id,
            messages: {
              create: {
                text: message,
                senderId: studentUser.id,
              },
            },
          },
        })
      }
    } catch (convErr) {
      console.warn("[PUBLIC] Could not create helpdesk conversation for password reset request:", convErr)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Invalid input", details: error.errors },
        },
        { status: 400 },
      )
    }

    console.error("Password reset request error:", error)
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to submit password reset request" },
      },
      { status: 500 },
    )
  }
}
