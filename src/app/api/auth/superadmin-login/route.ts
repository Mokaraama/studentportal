import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { comparePassword } from "@/lib/auth/password"
import { generateTokens } from "@/lib/auth/jwt"

export async function POST(request: NextRequest) {
  console.log("🔐 Superadmin login attempt");
  
  try {
    // Parse request body
    let body;
    try {
      body = await request.json();
      console.log("📦 Request body:", { email: body?.email });
    } catch (error) {
      console.error("❌ JSON parse error:", error);
      return NextResponse.json(
        {
          success: false,
          error: { code: "INVALID_JSON", message: "Invalid JSON in request body" },
        },
        { status: 400 },
      )
    }

    const { email, password } = body;

    // Validate input
    if (!email || !password) {
      console.log("❌ Missing email or password");
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Email and password are required",
          },
        },
        { status: 400 },
      )
    }

    // Find user by email
    console.log("🔍 Looking for superadmin with email:", email);
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user || user.role !== "SUPERADMIN") {
      console.log("❌ Superadmin not found or invalid role");
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid email or password",
          },
        },
        { status: 401 },
      )
    }

    // Check if user is active
    if (!user.isActive) {
      console.log("❌ Account is inactive");
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "ACCOUNT_INACTIVE",
            message: "Your account has been deactivated. Please contact support.",
          },
        },
        { status: 403 },
      )
    }

    // Verify password
    console.log("🔑 Verifying password...");
    const isPasswordValid = await comparePassword(password, user.passwordHash);
    console.log("🔑 Password valid:", isPasswordValid);
    
    if (!isPasswordValid) {
      console.log("❌ Invalid password");
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid email or password",
          },
        },
        { status: 401 },
      )
    }

    // Generate tokens
    console.log("🎫 Generating tokens...");
    const tokens = generateTokens({
      id: user.id,
      userId: user.id,
      role: user.role,
      email: user.email || undefined,
      phone: user.phone || undefined,
    });

    console.log("✅ Superadmin login successful for:", user.email);

    return NextResponse.json({
      success: true,
      data: {
        token: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        role: user.role,
        user: {
          id: user.id,
          name: user.email?.split("@")[0] || "Superadmin",
          email: user.email,
          phone: user.phone,
        },
      },
    });
  } catch (error) {
    console.error("❌ [v0] Superadmin login error:", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "An error occurred while processing your request. Please try again later.",
        },
      },
      { status: 500 },
    )
  }
}
