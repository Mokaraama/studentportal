import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyToken } from "@/lib/auth/middleware";
import { hashPassword } from "@/lib/auth/password";
import { z } from "zod";

const resetPasswordSchema = z.object({
  studentCode: z.string(),
  newPassword: z.string().min(6),
});

export async function POST(req: NextRequest) {
  try {
    const user = await verifyToken(req);
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "UNAUTHORIZED", message: "Unauthorized" },
        },
        { status: 401 }
      );
    }

    if (user.role !== "SUPERADMIN") {
      return NextResponse.json(
        {
          success: false,
          error: { code: "FORBIDDEN", message: "Access denied" },
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const validation = resetPasswordSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid input",
            details: validation.error.errors,
          },
        },
        { status: 400 }
      );
    }

    const { studentCode, newPassword } = validation.data;

    const student = await prisma.student.findUnique({
      where: { studentCode },
      include: { user: true },
    });

    if (!student || !student.user) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "NOT_FOUND", message: "Student not found" },
        },
        { status: 404 }
      );
    }

    const hashedPassword = await hashPassword(newPassword);

    await prisma.user.update({
      where: { id: student.userId },
      data: {
        passwordHash: hashedPassword,
        updatedAt: new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "SUPERADMIN_RESET_STUDENT_PASSWORD",
        targetType: "STUDENT",
        targetId: student.studentCode,
        changes: { message: `SuperAdmin reset password for student ${studentCode}` },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Student password reset successfully",
    });
  } catch (error) {
    console.error("Error resetting student password:", error);
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Internal server error" },
      },
      { status: 500 }
    );
  }
}