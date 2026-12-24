import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { comparePassword, hashPassword } from "@/lib/auth/password"
import { verifyToken, generateTokens } from "@/lib/auth/jwt"
import { extractTokenFromHeader } from "@/lib/auth/jwt"
 

import { changePasswordSchema } from "@/lib/validation/auth"
import { z } from "zod"

export async function POST(req: NextRequest) {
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
    console.log("[AUTH CHANGE-PASSWORD] Token payload:", payload)
    console.log("[AUTH CHANGE-PASSWORD] Token payload.role:", payload?.role)
    console.log("[AUTH CHANGE-PASSWORD] Token payload.role type:", typeof payload?.role)
    if (!payload) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "UNAUTHORIZED", message: "Invalid token" },
        },
        { status: 401 },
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

    const { currentPassword, newPassword, studentId, studentCode, facultyId, adminEmail } = validation.data

    const user = await prisma.user.findUnique({ where: { id: payload.userId }, include: { student: true } })
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "USER_NOT_FOUND", message: "User not found" } },
        { status: 404 },
      )
    }

    // If it's the first login, bypass current password check
    if (user.student?.mustChangePassword) {
      const newPasswordHash = await hashPassword(newPassword)
      await prisma.user.update({
        where: { id: payload.userId },
        data: { passwordHash: newPasswordHash },
      })

      // Ensure student exists before updating
      if (user.student && user.student.id) {
        await prisma.student.update({
          where: { id: user.student.id },
          data: {
            mustChangePassword: false,
            firstLogin: false,
          },
        })
      }

      // Generate new token with updated mustChangePassword status
      const newTokenPayload = {
        id: payload.id,
        userId: payload.userId,
        role: payload.role,
        email: payload.email,
        phone: payload.phone,
        studentCode: payload.studentCode,
        mustChangePassword: false, // Updated to false
      }

      const { accessToken, refreshToken } = generateTokens(newTokenPayload)

      return NextResponse.json({
        success: true,
        message: "Password changed successfully",
        data: {
          user: user,
          token: accessToken,
          refreshToken: refreshToken,
        },
      })
    }

    // If so, skip currentPassword validation and immediately update password
    if (
      (payload.role === "STUDENT" && user.student?.mustChangePassword) ||
      ((payload.role === "ADMIN" || payload.role === "SUPERADMIN") &&
        (studentId || studentCode || facultyId || adminEmail))
    ) {
      if (payload.role === "STUDENT") {
        const newPasswordHash = await hashPassword(newPassword)
        await prisma.user.update({
          where: { id: payload.userId },
          data: { passwordHash: newPasswordHash },
        })

        // Ensure student exists before updating
        if (user.student && user.student.id) {
          await prisma.student.update({
            where: { id: user.student.id },
            data: {
              mustChangePassword: false,
              firstLogin: false,
            },
          })
        }

        // Generate new token with updated mustChangePassword status
        const newTokenPayload = {
          id: payload.id,
          userId: payload.userId,
          role: payload.role,
          email: payload.email,
          phone: payload.phone,
          studentCode: payload.studentCode,
          mustChangePassword: false, // Updated to false
        }
        
        const { accessToken, refreshToken } = generateTokens(newTokenPayload)

        return NextResponse.json({
          success: true,
          message: "Password changed successfully",
          data: { 
            user: user,
            token: accessToken,
            refreshToken: refreshToken
          },
        })
      }

      if (payload.role === "SUPERADMIN") {
        if (adminEmail) {
          const targetUser = await prisma.user.findUnique({
            where: { email: adminEmail },
            include: { admin: true },
          })
          if (!targetUser || !targetUser.admin) {
            return NextResponse.json(
              {
                success: false,
                error: { code: "USER_NOT_FOUND", message: "Admin not found" },
              },
              { status: 404 },
            )
          }

          const newPasswordHash = await hashPassword(newPassword)
          await prisma.user.update({
            where: { id: targetUser.id },
            data: { passwordHash: newPasswordHash },
          })

          return NextResponse.json({
            success: true,
            message: "Admin password updated successfully",
          })
        }
      }

      if (studentCode) {
        const targetStudent = await prisma.student.findUnique({
          where: { studentCode },
          include: { user: true },
        })
        if (!targetStudent) {
          return NextResponse.json(
            {
              success: false,
              error: { code: "USER_NOT_FOUND", message: "User not found" },
            },
            { status: 404 },
          )
        }

        const newPasswordHash = await hashPassword(newPassword)
        await prisma.user.update({
          where: { id: targetStudent.userId },
          data: { passwordHash: newPasswordHash },
        })

        await prisma.student.update({
          where: { studentCode },
          data: { mustChangePassword: true },
        })

        return NextResponse.json({
          success: true,
          message: "Password updated successfully",
        })
      }

      if (studentId) {
        const targetStudent = await prisma.student.findUnique({
          where: { id: studentId },
          include: { user: true },
        })

        if (!targetStudent) {
          return NextResponse.json(
            {
              success: false,
              error: { code: "USER_NOT_FOUND", message: "User not found" },
            },
            { status: 404 },
          )
        }

        const newPasswordHash = await hashPassword(newPassword)
        await prisma.user.update({
          where: { id: targetStudent.userId },
          data: { passwordHash: newPasswordHash },
        })

        await prisma.student.update({
          where: { id: studentId },
          data: { mustChangePassword: true },
        })

        return NextResponse.json({
          success: true,
          message: "Password updated successfully",
        })
      }

      if (facultyId) {
        const students = await prisma.student.findMany({
          where: {
            facultyId,
          },
        })

        if (!students.length) {
          return NextResponse.json(
            {
              success: false,
              error: { code: "STUDENT_NOT_FOUND", message: "No students found for the selected faculty" },
            },
            { status: 404 },
          )
        }

        const newPasswordHash = await hashPassword(newPassword)
        for (const student of students) {
          await prisma.user.update({
            where: { id: student.userId },
            data: { passwordHash: newPasswordHash },
          })

          await prisma.student.update({
            where: { id: student.id },
            data: { mustChangePassword: true },
          })
        }

        return NextResponse.json({
          success: true,
          message: "Student passwords reset successfully",
        })
      }
    }

    // For regular password changes (not first login or targeted resets):
    // - SUPERADMIN may change their own password without providing currentPassword.
    // - Other roles must still provide and verify currentPassword.
    if (payload.role === "SUPERADMIN" && !studentId && !studentCode && !facultyId && !adminEmail) {
      const newPasswordHash = await hashPassword(newPassword)
      await prisma.user.update({
        where: { id: payload.userId },
        data: { passwordHash: newPasswordHash },
      })

      return NextResponse.json({
        success: true,
        message: "Password changed successfully",
      })
    }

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

    const isPasswordValid = await comparePassword(currentPassword, user.passwordHash)
    if (!isPasswordValid) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid current password",
          },
        },
        { status: 401 },
      )
    }

    const newPasswordHash = await hashPassword(newPassword)
    await prisma.user.update({
      where: { id: payload.userId },
      data: { passwordHash: newPasswordHash },
    })

    return NextResponse.json({
      success: true,
      message: "Password changed successfully",
    })
  } catch (error) {
    console.error("Change password error:", error)
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Internal server error" },
      },
      { status: 500 },
    )
  }
}

// PUT method for first-time password changes without authentication
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json()
    
    // Schema for first-time password change (no authentication required)
    const firstTimeSchema = z.object({
      phone: z.string().min(1, "Phone number is required"),
      newPassword: z.string().min(6, "Password must be at least 6 characters"),
      confirmPassword: z.string().min(6, "Confirm password is required"),
    })

    const validation = firstTimeSchema.safeParse(body)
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

    const { phone, newPassword, confirmPassword } = validation.data

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Passwords do not match" },
        },
        { status: 400 },
      )
    }

    // Find user by phone number
    const user = await prisma.user.findUnique({
      where: { phone },
      include: { student: true },
    })

    if (!user || !user.student) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "USER_NOT_FOUND", message: "Student not found" },
        },
        { status: 404 },
      )
    }

    // Check if this is a first-time password change
    if (!user.student.mustChangePassword) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "NOT_FIRST_TIME", message: "This is not a first-time password change" },
        },
        { status: 403 },
      )
    }

    // Update password and reset flags
    const newPasswordHash = await hashPassword(newPassword)
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newPasswordHash },
    })

    await prisma.student.update({
      where: { id: user.student.id },
      data: {
        mustChangePassword: false,
        firstLogin: false,
      },
    })

    // Generate tokens for the user
    const tokenPayload = {
      id: user.id,
      userId: user.id,
      role: user.role,
      email: user.email || undefined,
      phone: user.phone || undefined,
      studentCode: user.student.studentCode,
      mustChangePassword: false,
    }

    const { accessToken, refreshToken } = generateTokens(tokenPayload)

    return NextResponse.json({
      success: true,
      message: "Password changed successfully",
      data: {
        user: user,
        token: accessToken,
        refreshToken: refreshToken,
      },
    })
  } catch (error) {
    console.error("[AUTH CHANGE-PASSWORD PUT] Error:", error)
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "An error occurred" },
      },
      { status: 500 },
    )
  }
}

