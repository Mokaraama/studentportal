import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyToken } from "@/lib/auth/middleware";
import { hashPassword } from "@/lib/auth/password";
import { z } from "zod";

const resetPasswordSchema = z.object({
  adminEmail: z.string().email(),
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

    // Verify user is a superadmin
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

    const { adminEmail, newPassword } = validation.data;

    // Find admin by email
    const adminUser = await prisma.user.findFirst({
      where: { 
        email: adminEmail,
        role: "ADMIN"
      },
      include: { admin: true },
    });

    if (!adminUser || !adminUser.admin) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "NOT_FOUND", message: "Admin not found" },
        },
        { status: 404 }
      );
    }

    // Hash new password
    const hashedPassword = await hashPassword(newPassword);

    // Update password
    await prisma.user.update({
      where: { id: adminUser.id },
      data: {
        passwordHash: hashedPassword,
        updatedAt: new Date(),
      },
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "SUPERADMIN_RESET_ADMIN_PASSWORD",
        targetType: "ADMIN",
        targetId: adminUser.admin.id,
        changes: { message: `SuperAdmin reset password for admin ${adminEmail}` },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Admin password reset successfully",
    });
  } catch (error) {
    console.error("Error resetting admin password:", error);
    return NextResponse.json(
      {
        success: false,
        error: { code: "SERVER_ERROR", message: "Internal server error" },
      },
      { status: 500 }
    );
  }
}