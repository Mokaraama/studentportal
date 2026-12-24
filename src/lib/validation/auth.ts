import { z } from "zod"

export const studentLoginSchema = z.object({
  phone: z.string().optional(),
  studentCode: z.string().optional(),
  password: z.string().min(1, "Password is required"),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6, "Password must be at least 6 characters long"),
  studentId: z.string().optional(),
  studentCode: z.string().optional(),
  facultyId: z.string().optional(),
  adminEmail: z.string().email().optional(),
})
///