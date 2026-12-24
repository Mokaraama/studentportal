"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertCircle, ArrowLeft, Shield, Lock, Mail, Eye, EyeOff } from "lucide-react"
import Link from "next/link"
import { useAppDispatch } from "@/redux/hooks"
import { storeAuthData } from "@/lib/auth/client"
import { setAuth } from "@/redux/slices/authSlice"
import { apiClient } from "@/lib/api/client"
import type { User } from "@prisma/client"

export default function AdminLoginPage() {
  const router = useRouter()
  const dispatch = useAppDispatch()

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  })

  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      const requestData = {
        email: formData.email.trim(),
        password: formData.password,
      }

      const response = await apiClient.post<{
        token: string
        refreshToken: string
        user: User
      }>("/api/auth/admin-login", requestData)

      if (response.success && response.data) {
        const { token, refreshToken, user } = response.data
        storeAuthData(token, refreshToken, "ADMIN", user)
        dispatch(setAuth({ user, role: "ADMIN", token }))
        router.push("/admin/dashboard")
      } else {
        const errorMessage =
          typeof response.error === "string"
            ? response.error
            : response.error && typeof response.error === "object" && "message" in response.error
              ? (response.error as { message: string }).message
              : "Invalid email or password"

        setError(errorMessage)
        console.error("Login failed:", {
          response,
          error: response.error,
          timestamp: new Date().toISOString(),
        })
      }
    } catch (error: unknown) {
      console.error("❌ Login error:", error)

      if (error && typeof error === "object" && "response" in error) {
        const axiosError = error as {
          response?: {
            data?: { error?: string; message?: string }
            status?: number
          }
        }

        if (axiosError.response?.data) {
          const data = axiosError.response.data
          const errorMessage =
            typeof data.error === "string"
              ? data.error
              : typeof data.message === "string"
                ? data.message
                : "An error occurred during login"

          setError(errorMessage)
          setLoading(false)
          return
        }
      }

      if (error && typeof error === "object" && "request" in error) {
        setError("No response from server. Please check your connection.")
        setLoading(false)
        return
      }

      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred"
      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-4 sm:p-6">
      <Card className="w-full max-w-md border-0 shadow-2xl bg-white/90 backdrop-blur-lg">
        <CardHeader className="space-y-1 text-center relative pb-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push("/")}
            className="absolute left-4 top-4 h-8 w-8 text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-blue-500 to-purple-600 shadow-lg">
            <Shield className="h-8 w-8 text-white" />
          </div>

          <CardTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Admin Portal
          </CardTitle>
          <CardDescription className="text-base text-slate-600">
            Secure access to administrative controls
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <form onSubmit={handleSubmit} className="space-y-5" autoComplete="off">
            {error && (
              <div className="flex items-center gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-700 border border-red-200">
                <AlertCircle className="h-5 w-5 flex-shrink-0" />
                <span className="font-medium">{error}</span>
              </div>
            )}

            <div className="space-y-3">
              <Label htmlFor="email" className="text-sm font-semibold text-slate-700">
                Email Address
              </Label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                  <Mail className="h-5 w-5 text-slate-400" />
                </div>
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@university.edu"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  className="pl-10 h-11 border-2 border-slate-200 focus:border-blue-500 rounded-lg transition-colors"
                />
              </div>
            </div>

            <div className="space-y-3">
              <Label htmlFor="password" className="text-sm font-semibold text-slate-700">
                Password
              </Label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-400" />
                </div>
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                  name="current-password"
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  className="pl-10 pr-10 h-11 border-2 border-slate-200 focus:border-blue-500 rounded-lg transition-colors"
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 transition-colors"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-11 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold rounded-lg shadow-lg hover:shadow-xl transition-all duration-300"
              disabled={loading}
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                  Authenticating...
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4" />
                  Access Admin Dashboard
                </div>
              )}
            </Button>
          </form>

          <div className="pt-4 border-t border-slate-200">
            <div className="text-center text-sm text-slate-600">
              <span className="font-medium">Other Access Methods:</span>
              <div className="mt-2 flex flex-wrap justify-center gap-3 sm:gap-4">
                <Link
                  href="/login/student"
                  className="text-blue-600 hover:text-blue-700 font-medium hover:underline transition-colors"
                >
                  Student Login
                </Link>
                <span className="hidden text-slate-400 sm:inline">•</span>
                <Link
                  href="/login/superadmin"
                  className="text-purple-600 hover:text-purple-700 font-medium hover:underline transition-colors"
                >
                  Superadmin Login
                </Link>
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-blue-50 p-3 border border-blue-200">
            <p className="text-xs text-blue-700 text-center">
              <Shield className="h-3 w-3 inline mr-1" />
              Secure administrative access only
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}