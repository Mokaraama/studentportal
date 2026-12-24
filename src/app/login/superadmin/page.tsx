"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Crown, AlertCircle, ArrowLeft, Lock, Mail, Shield, Eye, EyeOff } from "lucide-react"
import Link from "next/link"
import { useAppDispatch } from "@/redux/hooks"
import { storeAuthData } from "@/lib/auth/client"
import { setAuth } from "@/redux/slices/authSlice"
import { apiClient } from "@/lib/api/client"
import type { User } from "@prisma/client"

export default function SuperadminLoginPage() {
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
      const response = await apiClient.post<{
        token: string
        refreshToken: string
        user: User
      }>("/api/auth/superadmin-login", formData)

      if (response.success && response.data) {
        const { token, refreshToken, user } = response.data

        storeAuthData(token, refreshToken, "SUPERADMIN", user)
        dispatch(setAuth({ user, role: "SUPERADMIN", token }))

        router.push("/superadmin/dashboard")
      } else {
        setError(response.error?.message || "Login failed")
      }
    } catch (err) {
      if (typeof err === 'object' && err !== null && 'name' in err && (err as { name?: string }).name === 'AbortError') {
        setError('Request timed out. Please check your connection and try again.')
      } else {
        setError('Network error. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-purple-50 via-indigo-50 to-pink-50 p-4 sm:p-6">
      <Card className="w-full max-w-md border-0 shadow-2xl bg-white/90 backdrop-blur-lg">
        <CardHeader className="space-y-1 text-center relative pb-6">
          {/* Go Back Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push('/')}
            className="absolute left-4 top-4 h-8 w-8 text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          {/* Superadmin Icon */}
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-purple-600 to-pink-600 shadow-lg">
            <Crown className="h-8 w-8 text-white" />
          </div>
          
          <CardTitle className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
            Superadmin Portal
          </CardTitle>
          <CardDescription className="text-base text-slate-600">
            System administrator access with full privileges
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5 p-4 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-5" autoComplete="off">
            {error && (
              <div className="flex items-center gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-700 border border-red-200">
                <AlertCircle className="h-5 w-5 flex-shrink-0" />
                <span className="font-medium">{error}</span>
              </div>
            )}

            {/* Email Input */}
            <div className="space-y-3">
              <Label htmlFor="email" className="text-sm font-semibold text-slate-700">
                Superadmin Email
              </Label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                  <Mail className="h-5 w-5 text-slate-400" />
                </div>
                <Input
                  id="email"
                  type="email"
                  placeholder="superadmin@university.edu"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  className="pl-10 h-11 border-2 border-slate-200 focus:border-purple-500 rounded-lg transition-colors"
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="space-y-3">
              <Label htmlFor="password" className="text-sm font-semibold text-slate-700">
                Master Password
              </Label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-400" />
                </div>
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter master password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                  className="pl-10 pr-10 h-11 border-2 border-slate-200 focus:border-purple-500 rounded-lg transition-colors"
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

            {/* Sign In Button */}
            <Button 
              type="submit" 
              className="w-full h-11 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-semibold rounded-lg shadow-lg hover:shadow-xl transition-all duration-300"
              disabled={loading}
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                  Authenticating...
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Crown className="h-4 w-4" />
                  Access System Controls
                </div>
              )}
            </Button>
          </form>

          {/* Login Links */}
          <div className="pt-4 border-t border-slate-200">
            <div className="text-center text-sm text-slate-600">
              <span className="font-medium">Other Access Levels:</span>
              <div className="flex flex-col sm:flex-row justify-center gap-3 sm:gap-4 mt-2">
                <Link 
                  href="/login/student" 
                  className="text-blue-600 hover:text-blue-700 font-medium hover:underline transition-colors"
                >
                  Student Portal
                </Link>
                <span className="text-slate-400 hidden sm:inline">•</span>
                <Link 
                  href="/login/admin" 
                  className="text-green-600 hover:text-green-700 font-medium hover:underline transition-colors"
                >
                  Admin Portal
                </Link>
              </div>
            </div>
          </div>

          {/* Security Warning */}
          <div className="rounded-lg bg-purple-50 p-3 border border-purple-200">
            <div className="flex items-center gap-2 justify-center">
              <Shield className="h-4 w-4 text-purple-600" />
              <p className="text-xs text-purple-700 font-medium">
                Highest privilege level - authorized access only
              </p>
            </div>
          </div>

          {/* Home Link */}
          <div className="text-center">
            <Link 
              href="/" 
              className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-800 transition-colors"
            >
              <ArrowLeft className="h-3 w-3" />
              Return to Home Page
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}