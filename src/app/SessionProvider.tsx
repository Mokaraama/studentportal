"use client"

import { useEffect } from "react"
import { useAppDispatch } from "@/redux/hooks"
import { setAuth, setLoading } from "@/redux/slices/authSlice"
import { apiClient } from "@/lib/api/client"
import type { AuthUser } from "@/redux/slices/authSlice"
import type { JWTPayload } from "@/lib/auth/jwt"

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch()

  useEffect(() => {
    async function checkSession() {
      dispatch(setLoading(true))
      try {
        // Disable auto-redirect here to avoid refresh loops on unauthenticated visits
        const response = await apiClient.get<JWTPayload>("/api/auth/session")
        if (response.success && response.data) {
          const tokenData = response.data
          // Create proper AuthUser object from token data
          // The JWTPayload has id, userId, role, and optional fields
          const user: AuthUser = {
            id: tokenData.id || tokenData.userId || '', // Use id or userId as fallback
            name: undefined, // JWTPayload doesn't have name, so set to undefined
            email: tokenData.email || null,
            phone: tokenData.phone || null,
            studentCode: tokenData.studentCode || undefined,
            mustChangePassword: tokenData.mustChangePassword || false
          }
          dispatch(setAuth({
            user: user,
            role: tokenData.role,
            token: "" // We don't have the actual token here, but we have the user data
          }))
        }
      } catch (error) {
        console.error("Session check failed:", error)
      } finally {
        dispatch(setLoading(false))
      }
    }

    checkSession()
  }, [dispatch])

  return <>{children}</>
}