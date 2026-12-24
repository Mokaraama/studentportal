// import { NextRequest, NextResponse } from "next/server";
// import { prisma } from "@/lib/prisma";
// import { verifyToken } from "@/lib/auth/middleware";

// export async function GET(req: NextRequest) {
//   try {
//     const user = await verifyToken(req);
//     if (!user) {
//       return NextResponse.json(
//         {
//           success: false,
//           error: { code: "UNAUTHORIZED", message: "Unauthorized" },
//         },
//         { status: 401 }
//       );
//     }

//     // Verify user is an admin
//     if (user.role !== "ADMIN") {
//       return NextResponse.json(
//         {
//           success: false,
//           error: { code: "FORBIDDEN", message: "Access denied" },
//         },
//         { status: 403 }
//       );
//     }

//     // Get admin profile with related data
//     const adminProfile = await prisma.admin.findUnique({
//       where: { userId: user.id },
//       include: {
//         user: {
//           select: {
//             email: true,
//             phone: true,
//             isActive: true,
//             createdAt: true,
//             updatedAt: true,
//           },
//         },
//         faculty: true,
//         department: true,
//       },
//     });

//     if (!adminProfile) {
//       return NextResponse.json(
//         {
//           success: false,
//           error: { code: "NOT_FOUND", message: "Admin profile not found" },
//         },
//         { status: 404 }
//       );
//     }

//     return NextResponse.json({
//       success: true,
//       data: adminProfile,
//     });
//   } catch (error) {
//     console.error("Error fetching admin profile:", error);
//     return NextResponse.json(
//       {
//         success: false,
//         error: { code: "SERVER_ERROR", message: "Internal server error" },
//       },
//       { status: 500 }
//     );
//   }
// }

import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/jwt"
import { extractTokenFromHeader } from "@/lib/auth/jwt"

export async function GET(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get("authorization"))
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "UNAUTHORIZED", message: "No token provided" },
        },
        { status: 401 },
      )
    }

    const payload = verifyToken(token)
    if (!payload || (payload.role !== "ADMIN" && payload.role !== "SUPERADMIN")) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "FORBIDDEN", message: "Access denied" },
        },
        { status: 403 },
      )
    }

    const admin = await prisma.admin.findUnique({
      where: { userId: payload.userId },
      include: { user: true },
    })

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "NOT_FOUND", message: "Admin not found" },
        },
        { status: 404 },
      )
    }

    return NextResponse.json({
      success: true,
      data: {
        id: admin.id,
        name: admin.name,
        user: {
          email: admin.user.email,
          isActive: admin.user.isActive,
          createdAt: admin.user.createdAt.toISOString(),
          updatedAt: admin.user.updatedAt.toISOString(),
        },
      },
    })
  } catch (error) {
    console.error("Get admin profile error:", error)
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Internal server error" },
      },
      { status: 500 },
    )
  }
}
