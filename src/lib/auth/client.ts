"use client"

import type { Role } from "@prisma/client"

const TOKEN_KEY = "auth_token"
const REFRESH_TOKEN_KEY = "refresh_token"
const ROLE_KEY = "user_role"
const USER_KEY = "user_data"

export interface AuthUser {
  id: string
  name?: string
  email?: string | null
  phone?: string | null
  studentCode?: string
  mustChangePassword?: boolean
}

/**
 * Store authentication data in localStorage and set cookie for middleware
 */
export function storeAuthData(
  token: string,
  refreshToken: string,
  role: Role,
  user: AuthUser,
): void {
  if (typeof window === "undefined") return 

  const storedUser: AuthUser = {
    id: user.id,
    name: user.name || user.email?.split("@")[0] || "User",
    email: user.email ?? undefined,
    phone: user.phone ?? undefined,
    studentCode: user.studentCode || undefined,
    mustChangePassword: user.mustChangePassword || false,
  }

  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
  localStorage.setItem(ROLE_KEY, role)
  localStorage.setItem(USER_KEY, JSON.stringify(storedUser))

  // Set token as cookie for middleware access
  document.cookie = `token=${token}; path=/; max-age=86400` // 24 hours
  if (role === "STUDENT") {
    const ts = Date.now()
    localStorage.setItem("lastActive", String(ts))
    document.cookie = `lastActive=${ts}; path=/; max-age=300`
  }
}

/**
 * Get authentication data from localStorage
 */
export function getAuthData(): {
  token: string | null
  refreshToken: string | null
  role: Role | null
  user: AuthUser | null
} {
  if (typeof window === "undefined")
    return { token: null, refreshToken: null, role: null, user: null }

  const token = localStorage.getItem(TOKEN_KEY)
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY)
  const role = localStorage.getItem(ROLE_KEY) as Role | null
  const user = localStorage.getItem(USER_KEY)

  try {
    return {
      token,
      refreshToken,
      role,
      user: user ? (JSON.parse(user) as AuthUser) : null,
    }
  } catch (error) {
    console.error("Failed to parse user data from localStorage", error)
    clearAuthData()
    return { token: null, refreshToken: null, role: null, user: null }
  }
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated(): boolean {
  const { token } = getAuthData()
  return !!token
}

/**
 * Clear all authentication data
 */
export function clearAuthData(): void {
  if (typeof window === "undefined") return

  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
  localStorage.removeItem(ROLE_KEY)
  localStorage.removeItem(USER_KEY)
  localStorage.removeItem("lastActive")
  
  // Clear token cookie
  document.cookie = 'token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT'
  document.cookie = 'lastActive=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT'
}

/**
 * Get authorization header for API requests
 */
export function getAuthHeader(): Record<string, string> {
  const { token } = getAuthData()
  return token ? { Authorization: `Bearer ${token}` } : {}
}
