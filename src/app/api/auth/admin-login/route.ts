// src/app/api/auth/admin-login/route.ts
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { comparePassword } from "@/lib/auth/password"
import { generateTokens } from "@/lib/auth/jwt"
import { Role } from "@prisma/client"

export async function POST(request: NextRequest) {
  console.log("🔐 Admin login attempt")
  
  try {
    // 1. Parse and validate request
    let body;
    try {
      body = await request.json()
      console.log("📦 Request body:", { email: body?.email })
    } catch (error) {
      console.error("❌ JSON parse error:", error)
      return NextResponse.json(
        {
          success: false,
          error: { code: "INVALID_JSON", message: "Invalid JSON in request body" },
        },
        { status: 400 }
      )
    }

    const { email, password } = body

    if (!email || !password) {
      console.log("❌ Missing email or password")
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Email and password are required" },
        },
        { status: 400 }
      )
    }

    // 2. Find admin user by email (ADMIN role only)
    console.log("🔍 Looking for admin with email:", email)
    const user = await prisma.user.findFirst({
      where: { 
        email: email.toLowerCase().trim(),
        role: Role.ADMIN,
      },
      include: { admin: true }
    })

    if (!user) {
      console.log("❌ Admin not found")
      return NextResponse.json(
        {
          success: false,
          error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password" },
        },
        { status: 401 }
      )
    }

    // 3. Check if account is active (user flag and admin status)
    if (!user.isActive || (user.role === Role.ADMIN && user.admin && user.admin.status === "inactive")) {
      console.log("❌ Account is inactive")
      return NextResponse.json(
        {
          success: false,
          error: { code: "ACCOUNT_INACTIVE", message: "Your account is inactive. Contact SuperAdmin." },
        },
        { status: 423 }
      )
    }

    // 4. Verify password
    console.log("🔑 Verifying password...")
    const isPasswordValid = await comparePassword(password, user.passwordHash)
    console.log("🔑 Password valid:", isPasswordValid)
    
    if (!isPasswordValid) {
      console.log("❌ Invalid password")
      return NextResponse.json(
        {
          success: false,
          error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password" },
        },
        { status: 401 }
      )
    }

    // 5. Generate tokens
    console.log("🎫 Generating tokens...")
    const tokens = generateTokens({
      id: user.id,
      userId: user.id,
      role: user.role,
      email: user.email || undefined,
      phone: user.phone || undefined,
    })

    console.log("✅ Admin login successful for:", user.email)

    // 6. Return success response
    return NextResponse.json({
      success: true,
      data: {
        token: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        role: user.role,
        user: {
          id: user.id,
          name: user.admin?.name || user.email?.split("@")[0] || "Admin",
          email: user.email,
          phone: user.phone,
        },
      },
    })

  } catch (error) {
    console.error("❌ [v0] Admin login error:", error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "An error occurred while processing your request",
        },
      },
      { status: 500 }
    )
  }
}