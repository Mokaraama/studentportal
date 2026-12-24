import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { comparePassword, hashPassword, validatePasswordStrength } from "@/lib/auth/password"
import { verifyToken } from "@/lib/auth/jwt"
import { extractTokenFromHeader } from "@/lib/auth/jwt"
import { z } from "zod"

const changePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
  confirmPassword: z.string().optional(),
  userId: z.string().optional(),
})

export async function PUT(req: NextRequest) {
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

    console.log("Token extracted:", token.substring(0, 20) + "...")
    
    const payload = verifyToken(token)
    console.log("Token verification result:", payload)
    console.log("Token role:", payload?.role)
    console.log("Token role type:", typeof payload?.role)
    
    if (!payload) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "UNAUTHORIZED", message: "Invalid token" },
        },
        { status: 401 },
      )
    }

    // Verify user is a student - this endpoint is only for students
    console.log("Checking role - payload.role:", payload.role, "expected: STUDENT");
    if (payload.role !== "STUDENT") {
      console.log("Role check failed! User is not a student. Role:", payload.role);
      return NextResponse.json(
        {
          success: false,
          error: { 
            code: "FORBIDDEN", 
            message: "Access denied. This endpoint is for students only. Admins should use /api/auth/change-password or /api/admin/students/reset-password instead."
          },
        },
        { status: 403 },
      )
    }

    const body = await req.json()
    const validation = changePasswordSchema.safeParse(body)
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: validation.error.errors[0]?.message || "Invalid input",
          },
        },
        { status: 400 },
      )
    }

    const { currentPassword, newPassword, confirmPassword } = validation.data

    // Validate password match if confirmPassword provided
    if (confirmPassword && newPassword !== confirmPassword) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "PASSWORD_MISMATCH", message: "Passwords do not match" },
        },
        { status: 400 },
      )
    }

    // Validate password strength
    const strengthCheck = validatePasswordStrength(newPassword)
    if (!strengthCheck.valid) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "WEAK_PASSWORD",
            message: strengthCheck.errors[0] || "Password is too weak",
          },
        },
        { status: 400 },
      )
    }

    console.log("Looking for student with JWT payload:", payload)
    
    // First try to find student by their primary key (id from JWT)
    let student = await prisma.student.findUnique({
      where: { id: payload.id }, // payload.id is the student's primary key (CUID)
      include: { user: true },
    })

    console.log("Student lookup by primary key (id):", student)

    // Fallback: try to find student by userId if primary key lookup fails
    if (!student && payload.userId) {
      console.log("Primary key lookup failed, trying userId lookup:", payload.userId)
      student = await prisma.student.findUnique({
        where: { userId: payload.userId }, // payload.userId is the User.id from JWT
        include: { user: true },
      })
      console.log("Student lookup by userId result:", student)
    }

    // Fallback: try to find student by studentCode if userId lookup fails
    if (!student && payload.studentCode) {
      console.log("UserId lookup failed, trying studentCode lookup:", payload.studentCode)
      student = await prisma.student.findUnique({
        where: { studentCode: payload.studentCode },
        include: { user: true },
      })
      console.log("Student lookup by studentCode result:", student)
    }

    console.log("Final student lookup result:", student)

    if (!student || !student.user) {
      return NextResponse.json(
        {
          success: false,
          error: { 
            code: "STUDENT_NOT_FOUND", 
            message: "Student not found",
            details: `No student found for id: ${payload.id}${payload.userId ? ` or userId: ${payload.userId}` : ''}${payload.studentCode ? ` or studentCode: ${payload.studentCode}` : ''}`
          },
        },
        { status: 404 },
      )
    }

    // First-time login: mustChangePassword is true, no current password needed
    if (student.mustChangePassword) {
      const newPasswordHash = await hashPassword(newPassword)
      await prisma.$transaction([
        prisma.user.update({
          where: { id: student.userId }, // Use the student's userId relationship
          data: { passwordHash: newPasswordHash },
        }),
        prisma.student.update({
          where: { id: student.id }, // Use the student's primary key
          data: { 
            mustChangePassword: false,
            firstLogin: false 
          },
        }),
      ])

      return NextResponse.json({
        success: true,
        data: { user: student.user },
        message: "Password set successfully. You can now access your account.",
        requiresPasswordChange: false,
      })
    }

    // Changing password from settings: current password is required
    if (!currentPassword) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "CURRENT_PASSWORD_REQUIRED",
            message: "Current password is required",
          },
        },
        { status: 400 },
      )
    }

    const isCurrentPasswordValid = await comparePassword(currentPassword, student.user.passwordHash)

    if (!isCurrentPasswordValid) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_PASSWORD",
            message: "Current password is incorrect",
          },
        },
        { status: 400 },
      )
    }

    const newPasswordHash = await hashPassword(newPassword)
    await prisma.user.update({
      where: { id: student.userId }, // Use the student's userId relationship
      data: { passwordHash: newPasswordHash },
    })

    return NextResponse.json({
      success: true,
      data: { user: student.user },
      message: "Password changed successfully",
      requiresPasswordChange: false,
    })
  } catch (error) {
    console.error("Error changing password:", error)
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred" },
      },
      { status: 500 },
    )
  }
}
