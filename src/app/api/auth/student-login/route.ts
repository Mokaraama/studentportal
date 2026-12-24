import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { comparePassword } from "@/lib/auth/password"
import { generateTokens } from "@/lib/auth/jwt"
import { studentLoginSchema } from "@/lib/validation/auth"
import type { Role } from "@prisma/client"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    console.log("Received student login request with body:", body)

    const validation = studentLoginSchema.safeParse(body)
    if (!validation.success) {
      console.error("Student login validation failed:", validation.error.errors)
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

    const { phone, studentCode, password } = validation.data

    // Find student by phone or studentCode
    let student = null;
    
    if (phone) {
      // Normalize phone number by removing all non-digit characters
      const normalizedPhone = phone.replace(/\D/g, '');
      
      // Try to find student with exact match first
      student = await prisma.student.findFirst({
        where: { 
          user: { 
            OR: [
              { phone: normalizedPhone },
              { phone: { contains: normalizedPhone } },
              { phone: { contains: normalizedPhone.replace(/^0/, '') } },
              { phone: { contains: `+${normalizedPhone}` } },
              { phone: { contains: `+251${normalizedPhone.replace(/^0/, '')}` } }
            ]
          } 
        },
        include: { user: true },
      });
      
      console.log('Searching for phone:', {
        normalizedPhone,
        found: !!student,
        storedPhone: student?.user?.phone
      });
    } else if (studentCode) {
      student = await prisma.student.findFirst({
        where: { studentCode },
        include: { user: true },
      });
      
      console.log('Searching for student code:', {
        studentCode,
        found: !!student
      });
    }

    if (!student || !student.user) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_CREDENTIALS",
            message: phone ? "Invalid phone or password" : "Invalid student code or password",
          },
        },
        { status: 401 },
      )
    }

    const passwordValid = await comparePassword(password, student.user.passwordHash)
    if (!passwordValid) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_CREDENTIALS",
            message: phone ? "Invalid phone or password" : "Invalid student code or password",
          },
        },
        { status: 401 },
      )
    }

    console.log("Generating tokens for student:", {
      userId: student.userId,
      studentCode: student.studentCode,
      mustChangePassword: student.mustChangePassword,
      userPhone: student.user.phone
    })

    // FIXED: Proper token payload with correct typing
    const tokens = generateTokens({
      id: student.id, // Use the student's primary key (CUID)
      userId: student.userId, // Use the foreign key to User table
      role: student.user.role as Role,
      email: student.user.email || undefined,
      phone: student.user.phone || undefined,
      studentCode: student.studentCode,
      mustChangePassword: student.mustChangePassword,
    });

    console.log("JWT Token generated with:", {
      id: student.id,
      userId: student.userId,
      studentCode: student.studentCode,
      mustChangePassword: student.mustChangePassword
    });

    // FIXED: Update lastLogin without TypeScript errors
    try {
      await prisma.student.update({
        where: { id: student.id },
        data: { 
          // Only update fields that exist in your schema
          // Remove lastLogin if it doesn't exist in your Prisma schema
          updatedAt: new Date() // Use updatedAt as alternative
        },
      });
    } catch {
      console.log("Note: lastLogin field might not exist in schema, using updatedAt instead");
    }

    return NextResponse.json({
      success: true,
      data: {
        token: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        role: student.user.role,
        user: {
          id: student.user.id,
          phone: student.user.phone,
          studentCode: student.studentCode,
          name: student.name,
          email: student.user.email,
          mustChangePassword: student.mustChangePassword,
        },
      },
    })
  } catch (error) {
    console.error("Student login error:", error)
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "An error occurred during login",
        },
      },
      { status: 500 },
    )
  }
}