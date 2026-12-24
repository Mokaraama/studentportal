"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface UserData {
  mustChangePassword?: boolean
  phone?: string
  // Add other user properties here as needed
}

interface AuthData {
  token?: string
  refreshToken?: string
  userData?: UserData
  role?: string
}

export default function ChangePasswordPage() {
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [currentPassword, setCurrentPassword] = useState("")
  const [isFirstTimeChange, setIsFirstTimeChange] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [authData, setAuthData] = useState<AuthData | null>(null)
  const router = useRouter()

  // Check if this is a first-time change based on user data
  useEffect(() => {
    const authData = JSON.parse(localStorage.getItem("authData") || "{}")
    setAuthData(authData)
    if (authData.userData?.mustChangePassword) {
      setIsFirstTimeChange(true)
    }
  }, [])

  async function handleRequestAdminHelp() {
    setError("")

    const storedAuthData = authData || JSON.parse(localStorage.getItem("authData") || "{}")
    const token = storedAuthData?.token || ""

    if (!token) {
      setError("Authentication required to contact admin. Please login again.")
      return
    }

    try {
      setLoading(true)

      const response = await fetch("/api/helpdesk/conversations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          departmentType: "IT",
          requestType: "TECHNICAL_SUPPORT",
          subject: "Password change request",
          message:
            "I need assistance changing my password. Please review my account and help me reset or change my password.",
          priority: "HIGH",
        }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        setError(data?.error?.message || "Failed to send request to admin")
        return
      }

      toast.success("Your request has been sent to the admin. They will contact you via the helpdesk.")
    } catch {
      setError("An error occurred while contacting admin. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match")
      return
    }

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters long")
      return
    }

    setLoading(true)

    try {
      console.log("[v0] Auth data from localStorage:", {
        hasToken: !!authData?.token,
        hasRefreshToken: !!authData?.refreshToken,
      })

      // Handle case where authData is null (empty localStorage) but it's first time change
      const token = authData?.token || ""
      if (!token && !isFirstTimeChange) {
        setError("Authentication required. Please login again.")
        setLoading(false)
        return
      }

      // For first-time password change without token, include phone number
      const phone = authData?.userData?.phone || localStorage.getItem("tempPhone") || ""
      const requestBody = isFirstTimeChange
        ? {
            phone,
            newPassword,
            confirmPassword,
          }
        : { currentPassword, newPassword, confirmPassword }

      // Store phone temporarily for first-time users
      if (isFirstTimeChange && phone) {
        localStorage.setItem("tempPhone", phone)
      }

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      }

      // Only add Authorization header if token exists
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const response = await fetch("/api/auth/change-password", {
        method: token ? "POST" : "PUT",
        headers,
        body: JSON.stringify(requestBody),
      })

      console.log("[v0] Change password response status:", response.status)

      const data = await response.json()
      console.log("[v0] Change password response:", data)

      if (!data.success) {
        setError(data.error?.message || "Failed to change password")
        setLoading(false)
        return
      }

      if (data.data?.token && data.data?.refreshToken) {
        localStorage.setItem(
          "authData",
          JSON.stringify({
            token: data.data.token,
            refreshToken: data.data.refreshToken,
            role: authData?.role || "STUDENT",
            userData: data.data.user || {},
          }),
        )
        console.log("[v0] Updated localStorage with new tokens")
      }

      // Redirect to dashboard after successful password change
      router.push("/student/dashboard")
    } catch (error) {
      console.error("[v0] Password change error:", error)
      setError("An error occurred. Please try again.")
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Change Password</CardTitle>
          <CardDescription>
            {isFirstTimeChange ? "Please set a new password for your account" : "Update your account password"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {!isFirstTimeChange && (
              <div>
                <label htmlFor="current-password" className="block text-sm font-medium mb-1">
                  Current Password
                </label>
                <Input
                  id="current-password"
                  type="password"
                  placeholder="Enter your current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required={!isFirstTimeChange}
                  disabled={loading}
                />
              </div>
            )}

            <div>
              <label htmlFor="new-password" className="block text-sm font-medium mb-1">
                New Password
              </label>
              <Input
                id="new-password"
                type="password"
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div>
              <label htmlFor="confirm-password" className="block text-sm font-medium mb-1">
                Confirm Password
              </label>
              <Input
                id="confirm-password"
                type="password"
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            {error && <div className="bg-destructive/10 text-destructive text-sm p-3 rounded">{error}</div>}

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Changing Password..." : "Change Password"}
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={loading}
              className="w-full"
              onClick={handleRequestAdminHelp}
            >
              Contact admin for password help
            </Button>

            {!authData?.userData?.mustChangePassword && (
              <button
                type="button"
                onClick={() => setIsFirstTimeChange(!isFirstTimeChange)}
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                {isFirstTimeChange ? "I have a current password" : "First time changing password?"}
              </button>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
