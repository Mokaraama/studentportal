import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withAuth, AuthenticatedRequest } from "@/lib/auth/middleware";
import { Role } from "@prisma/client";

async function handler(req: AuthenticatedRequest) {
  try {
    // Verify the user is a student
    if (req.user?.role !== Role.STUDENT) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
        { status: 403 }
      );
    }

    // Fetch only active admin users with their admin records
    const admins = await prisma.admin.findMany({
      where: {
        user: {
          isActive: true,
          role: Role.ADMIN,
        },
      },
      select: {
        id: true,
        name: true,
        user: {
          select: {
            email: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    // Format the response to include admin id and email
    const formattedAdmins = admins.map((admin) => ({
      id: admin.id,
      email: admin.user.email,
    }));

    return NextResponse.json({
      success: true,
      data: formattedAdmins,
    });
  } catch (error) {
    console.error("[API] Get available admins error:", error);
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "An error occurred" },
      },
      { status: 500 }
    );
  }
}

export const GET = withAuth(handler);