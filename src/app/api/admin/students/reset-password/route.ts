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

    // Verify user is an admin
    if (user.role !== "ADMIN") {
      return NextResponse.json(
        {
          success: false,
          error: { code: "FORBIDDEN", message: "Access denied" },
        },
        { status: 403 }
      );
    }

    const admin = await prisma.admin.findUnique({
      where: { userId: user.userId },
      select: { facultyId: true },
    });

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "NOT_FOUND", message: "Admin not found" },
        },
        { status: 404 }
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

    // Find student by student code
    const student = await prisma.student.findUnique({
      where: { studentCode },
    });

    // Allow resetting password for any student regardless of admin's faculty
    if (!student) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "NOT_FOUND", message: "Student not found" },
        },
        { status: 404 }
      );
    }

    // Hash new password
    const hashedPassword = await hashPassword(newPassword);

    // Update password and set mustChangePassword flag
    await prisma.user.update({
      where: { id: student.userId },
      data: {
        passwordHash: hashedPassword,
        updatedAt: new Date(),
      },
    });

    // Set mustChangePassword flag to true
    await prisma.student.update({
      where: { studentCode },
      data: { mustChangePassword: true },
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: user.userId,
        action: "ADMIN_RESET_STUDENT_PASSWORD",
        targetType: "STUDENT",
        targetId: student.studentCode,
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
        error: { code: "SERVER_ERROR", message: "Internal server error" },
      },
      { status: 500 }
    );
  }
}
