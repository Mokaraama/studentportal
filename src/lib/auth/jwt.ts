import jwt, { type SignOptions } from "jsonwebtoken"
import type { Role } from "@prisma/client"

const JWT_SECRET = process.env.JWT_SECRET
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET

if (process.env.NODE_ENV === "production") {
  if (!JWT_SECRET || JWT_SECRET === "your-super-secret-jwt-key") {
    console.error("JWT_SECRET is not set in production; using fallback key")
  }
  if (!JWT_REFRESH_SECRET || JWT_REFRESH_SECRET === "your-super-secret-refresh-key") {
    console.error("JWT_REFRESH_SECRET is not set in production; using fallback key")
  }
}

const FINAL_JWT_SECRET = JWT_SECRET || "your-super-secret-jwt-key"
const FINAL_JWT_REFRESH_SECRET = JWT_REFRESH_SECRET || "your-super-secret-refresh-key"
const JWT_EXPIRES_IN: number = (() => {
  const v = process.env.JWT_EXPIRES_IN
  const n = v ? Number(v) : NaN
  return Number.isFinite(n) && n > 0 ? n : 60 * 60 * 2 // 2 hours
})()
const REFRESH_TOKEN_EXPIRES_IN: number = (() => {
  const v = process.env.REFRESH_TOKEN_EXPIRES_IN
  const n = v ? Number(v) : NaN
  return Number.isFinite(n) && n > 0 ? n : 60 * 60 * 24 * 30 // 30 days
})()

export interface JWTPayload {
  id: string           // For students: Student.id, for admins: User.id
  userId: string       
  role: Role
  email?: string
  phone?: string
  studentCode?: string
  mustChangePassword?: boolean
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
}

export function generateTokens(payload: JWTPayload): TokenPair {
  const accessOpts: SignOptions = { expiresIn: JWT_EXPIRES_IN }
  const accessToken: string = jwt.sign(payload as object, FINAL_JWT_SECRET, accessOpts)

  const refreshOpts: SignOptions = { expiresIn: REFRESH_TOKEN_EXPIRES_IN }
  const refreshToken: string = jwt.sign({ userId: payload.userId, role: payload.role } as object, FINAL_JWT_REFRESH_SECRET, refreshOpts)

  return { accessToken, refreshToken }
}

export function verifyAccessToken(token: string, options?: jwt.VerifyOptions): JWTPayload | null {
  try {
    const decoded = jwt.verify(token, FINAL_JWT_SECRET, options) as JWTPayload
    return decoded
  } catch {
    return null
  }
}

export function verifyRefreshToken(token: string): { userId: string; role: Role } | null {
  try {
    const decoded = jwt.verify(token, FINAL_JWT_REFRESH_SECRET) as { userId: string; role: Role }
    return decoded
  } catch {
    return null
  }
}

export function extractTokenFromHeader(authHeader: string | null): string | null {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null
  }
  return authHeader.substring(7)
}

export function verifyToken(token: string, options?: jwt.VerifyOptions): JWTPayload | null {
  return verifyAccessToken(token, options)
}
