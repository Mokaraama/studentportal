import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { comparePassword, hashPassword } from "@/lib/auth/password";
import { verifyToken } from "@/lib/auth/jwt";
import { extractTokenFromHeader } from "@/lib/auth/jwt";
import { changePasswordSchema } from "@/lib/validation/auth";

export async function POST(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get("authorization"));
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "UNAUTHORIZED", message: "No token provided" },
        },
        { status: 401 }
      );
    }

    const payload = verifyToken(token);
    if (!payload || payload.role !== "ADMIN") {
      return NextResponse.json(
        {
          success: false,
          error: { code: "UNAUTHORIZED", message: "Invalid token or role" },
        },
        { status: 401 }
      );
    }

    const body = await req.json();
    const validation = changePasswordSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: validation.error.errors[0]?.message || "Invalid input",
          },
        },
        { status: 400 }
      );
    }

    const { currentPassword, newPassword } = validation.data;

    if (!currentPassword) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "CURRENT_PASSWORD_REQUIRED", message: "Current password is required" },
        },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "USER_NOT_FOUND", message: "User not found" } },
        { status: 404 }
      );
    }

    const passwordValid = await comparePassword(currentPassword, user.passwordHash);
    if (!passwordValid) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "INVALID_PASSWORD", message: "Current password is incorrect" },
        },
        { status: 400 }
      );
    }

    const newPasswordHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: payload.userId },
      data: { passwordHash: newPasswordHash },
    });

    return NextResponse.json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    console.error("Change password error:", error);
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Internal server error" },
      },
      { status: 500 }
    );
  }
}
