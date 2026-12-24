import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyToken, extractTokenFromHeader } from "@/lib/auth/jwt";

export async function GET(req: NextRequest) {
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
    if (!payload) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "UNAUTHORIZED", message: "Invalid or expired token" },
        },
        { status: 401 }
      );
    }

    // Verify user is a student
    if (payload.role !== "STUDENT") {
      return NextResponse.json(
        {
          success: false,
          error: { code: "FORBIDDEN", message: "Access denied" },
        },
        { status: 403 }
      );
    }

    // Get student profile with related data
    const studentProfile = await prisma.student.findUnique({
      where: { userId: payload.userId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            phone: true,
            isActive: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        department: {
          select: {
            id: true,
            name: true,
          },
        },
        faculty: {
          select: {
            name: true,
            displayName: true,
          },
        },
      },
    });

    if (!studentProfile || !studentProfile.user) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "NOT_FOUND", message: "Student profile not found" },
        },
        { status: 404 }
      );
    }

    const dto = {
      id: studentProfile.id,
      name: studentProfile.name,
      studentCode: studentProfile.studentCode,
      user: {
        id: studentProfile.user.id,
        email: studentProfile.user.email ?? "",
        phone: studentProfile.user.phone ?? undefined,
        role: payload.role,
        isActive: studentProfile.user.isActive,
        createdAt: studentProfile.user.createdAt.toISOString(),
        updatedAt: studentProfile.user.updatedAt.toISOString(),
      },
      faculty: studentProfile.faculty?.displayName || studentProfile.faculty?.name || "",
      department: studentProfile.department
        ? {
            id: studentProfile.department.id,
            name: studentProfile.department.name,
          }
        : undefined,
      entryYear: studentProfile.entryYear,
      currentSemester: studentProfile.currentSemester,
      shift: studentProfile.shift,
    };

    return NextResponse.json({
      success: true,
      data: dto,
    });
  } catch (error) {
    console.error("Error fetching student profile:", error);
    return NextResponse.json(
      {
        success: false,
        error: { code: "SERVER_ERROR", message: "Internal server error" },
      },
      { status: 500 }
    );
  }
}
