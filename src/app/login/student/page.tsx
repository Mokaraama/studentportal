"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from 'next/navigation'
import { apiClient } from "@/lib/api/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Phone, Lock, AlertCircle, Eye, EyeOff, BookOpen, ArrowLeft, GraduationCap } from 'lucide-react'
import Link from "next/link"
import { useAppDispatch } from "@/redux/hooks"
import { useToast } from "@/components/ui/use-toast"
import { storeAuthData } from "@/lib/auth/client"
import { setAuth } from "@/redux/slices/authSlice"
import type { Role } from "@prisma/client"

export default function StudentLoginPage() {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const [loginMethod, setLoginMethod] = useState<"phone" | "studentCode">("phone")
  const [phone, setPhone] = useState("")
  const [studentCode, setStudentCode] = useState("")
  const [password, setPassword] = useState("")
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState("")
  const [passwordError, setPasswordError] = useState("")
  const [loading, setLoading] = useState(false)
  const [changePasswordLoading, setChangePasswordLoading] = useState(false)
  const [showChangePassword, setShowChangePassword] = useState(false)
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [tempAuthData, setTempAuthData] = useState<{
    token: string
    refreshToken: string
    role: Role
    user: {
      id: string
      phone?: string | null
      studentCode?: string
      name?: string
      mustChangePassword: boolean
    }
  } | null>(null)
  const { toast } = useToast()

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    try {
      const loginData =
        loginMethod === "phone" ? { phone: phone.trim(), password } : { studentCode: studentCode.trim(), password }

      const response = await apiClient.post<{
        token: string
        refreshToken: string
        user: {
          id: string
          phone?: string | null
          studentCode?: string
          name?: string
          mustChangePassword: boolean
        }
        role: Role
      }>("/api/auth/student-login", loginData)

      if (!response.success || !response.data) {
        let errorMessage = "Invalid login credentials. Please check and try again."

        if (response.error) {
          if (typeof response.error === "object" && "message" in response.error) {
            const serverError = response.error as { message: string; code?: string }
            errorMessage = serverError.message

            if (serverError.code === "INVALID_CREDENTIALS") {
              errorMessage =
                loginMethod === "phone"
                  ? "The phone number or password you entered is incorrect."
                  : "The student code or password you entered is incorrect."
            } else if (serverError.code === "USER_NOT_FOUND") {
              errorMessage =
                loginMethod === "phone"
                  ? "No account found with this phone number. Please check your phone number or try student code login."
                  : "No account found with this student code. Please check your student code or try phone login."
            } else if (serverError.code === "INVALID_PASSWORD") {
              errorMessage = "The password you entered is incorrect. Please try again."
            } else if (serverError.code === "VALIDATION_ERROR") {
              errorMessage = "Please check your input format and try again."
            }
          } else if (typeof response.error === "string") {
            errorMessage = response.error
          }
        }

        throw new Error(errorMessage)
      }

      const { token, refreshToken, user, role } = response.data

      if (user.mustChangePassword) {
        if (loginMethod === "phone" && phone) {
          localStorage.setItem("tempPhone", phone)
        }
        setTempAuthData({ token, refreshToken, user, role })
        setShowChangePassword(true)
      } else {
        storeAuthData(token, refreshToken, role, user)
        dispatch(setAuth({ user, role, token }))
        toast({
          title: "Login Successful",
          description: `Welcome back${user.name ? `, ${user.name}` : ""}! Redirecting to your dashboard...`,
          variant: "default",
        })
        router.push("/student/dashboard")
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "An unexpected error occurred during login. Please try again."
      setError(errorMessage)
      toast({
        title: "Login Failed",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handlePasswordChange = async () => {
    setPasswordError("")

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.")
      return
    }

    if (newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters long.")
      return
    }

    setChangePasswordLoading(true)

    if (!tempAuthData) {
      setPasswordError("Authentication data is missing. Please log in again.")
      setChangePasswordLoading(false)
      return
    }

    try {
      interface ChangePasswordResponse {
        success: boolean
        data?: {
          user: { id: string; phone?: string | null; studentCode?: string; name?: string; mustChangePassword: boolean }
        }
        message?: string
        error?: { message: string }
      }

      let response: ChangePasswordResponse

      if (tempAuthData.user.mustChangePassword) {
        const phone = localStorage.getItem("tempPhone") || tempAuthData.user.phone
        const fetchResponse = await fetch("/api/auth/change-password", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            phone,
            newPassword,
            confirmPassword,
          }),
        })
        response = await fetchResponse.json()
      } else {
        const apiResponse = await apiClient.put<{
          user: { id: string; phone?: string | null; studentCode?: string; name?: string; mustChangePassword: boolean }
        }>(
          "/api/auth/change-password",
          {
            newPassword,
            confirmPassword,
            currentPassword,
          },
          {
            headers: { Authorization: `Bearer ${tempAuthData.token}` },
          },
        )
        response = apiResponse
      }

      if (!response.success) {
        throw new Error(response.error?.message || "Failed to update password")
      }

      const updatedAuthData = {
        ...tempAuthData,
        user: {
          ...tempAuthData.user,
          mustChangePassword: false,
        },
      }

      storeAuthData(updatedAuthData.token, updatedAuthData.refreshToken, updatedAuthData.role, updatedAuthData.user)

      dispatch(
        setAuth({
          user: updatedAuthData.user,
          role: updatedAuthData.role,
          token: updatedAuthData.token,
        }),
      )

      toast({
        title: "Success",
        description: "Password updated successfully. Redirecting to dashboard...",
        variant: "default",
      })

      router.push("/student/dashboard")

      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      setShowChangePassword(false)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to update password"
      setPasswordError(errorMessage)
      toast({
        title: "Password Update Failed",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setChangePasswordLoading(false)
    }
  }

  const clearError = () => {
    setError("")
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 p-4 sm:p-6">
      <div className="w-full max-w-md flex flex-col">
        <Card className="bg-white border-0 shadow-xl rounded-3xl relative flex-1 flex flex-col">
          {/* Back button */}
          <button
            onClick={() => router.back()}
            className="absolute top-6 left-6 text-gray-600 hover:text-gray-800 transition-colors"
            aria-label="Go back"
          >
            <ArrowLeft className="h-4 w-5" />
          </button>

          <CardHeader className="space-y-2 pt-8 pb-3 text-center">
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-full bg-purple-500 flex items-center justify-center shadow-lg">
                <GraduationCap className="w-8 h-8 text-gray-800" />
              </div>
            </div>
            <div>
              <CardTitle className="text-2xl font-bold text-gray-900">Student Login</CardTitle>
              <p className="text-gray-600 text-xs mt-1">Enter your phone details to continue</p>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 pb-4 flex-1 overflow-y-auto max-h-[calc(100vh-220px)]">
            <div className="flex gap-0 border-2 border-pink-300 rounded-full p-1.5 bg-white">
              <button
                type="button"
                onClick={() => {
                  setLoginMethod("phone")
                  clearError()
                }}
                className={`flex-1 py-2.5 px-4 rounded-full text-sm font-semibold transition-all ${
                  loginMethod === "phone"
                    ? "bg-gradient-to-r from-pink-500 to-pink-600 text-white shadow-md"
                    : "text-gray-600 hover:text-gray-800"
                }`}
              >
                <span className="flex items-center justify-center gap-2">
                  <Phone className={`h-5 w-5 ${loginMethod === "phone" ? "text-white" : "text-gray-400"}`} />
                  Phone
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMethod("studentCode")
                  clearError()
                }}
                className={`flex-1 py-2.5 px-4 rounded-full text-sm font-semibold transition-all ${
                  loginMethod === "studentCode"
                    ? "bg-gradient-to-r from-pink-500 to-pink-600 text-white shadow-md"
                    : "text-gray-600 hover:text-gray-800"
                }`}
              >
                <span className="flex items-center justify-center gap-2">
                  <BookOpen className={`h-5 w-5 ${loginMethod === "studentCode" ? "text-white" : "text-teal-500"}`} />
                  Student Code
                </span>
              </button>
            </div>

            {error && (
              <Alert variant="destructive" className="bg-red-50 border-red-200">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-red-700">{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              {loginMethod === "phone" ? (
                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-gray-700 text-sm font-semibold">
                    Phone Number
                  </Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-pink-500" />
                    <Input
                      id="phone"
                      type="tel"
                      placeholder="Enter your phone number"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value)
                        clearError()
                      }}
                      className="pl-10 bg-white border-2 border-gray-200 text-gray-900 placeholder-gray-400 rounded-2xl h-12 focus:border-pink-500 focus:ring-pink-500 transition-colors"
                      required
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="studentCode" className="text-gray-700 text-sm font-semibold">
                    Student Code
                  </Label>
                  <div className="relative">
                    <BookOpen className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-teal-500" />
                    <Input
                      id="studentCode"
                      type="text"
                      placeholder="e.g., ATR/1234/12"
                      value={studentCode}
                      onChange={(e) => {
                        setStudentCode(e.target.value)
                        clearError()
                      }}
                      className="pl-10 bg-white border-2 border-gray-200 text-gray-900 placeholder-gray-400 rounded-2xl h-12 focus:border-pink-500 focus:ring-pink-500 transition-colors"
                      required
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="password" className="text-gray-700 text-sm font-semibold">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      clearError()
                    }}
                    className="pl-10 pr-10 bg-white border-2 border-gray-200 text-gray-900 placeholder-gray-400 rounded-2xl h-12 focus:border-pink-500 focus:ring-pink-500 transition-colors"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <Link
                  href="/login/student/reset-request"
                  className="text-[11px] text-pink-600 hover:text-pink-700 font-semibold hover:underline mt-1"
                >
                  Forgot password?
                </Link>
              </div>

              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-purple-500 via-pink-500 to-pink-600 hover:from-purple-600 hover:via-pink-600 hover:to-pink-700 text-white font-bold h-12 rounded-2xl text-base transition-all shadow-lg"
                disabled={loading}
              >
                {loading ? (
                  <div className="flex items-center justify-center">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2" />
                    Signing in...
                  </div>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>

            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-gray-300" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-3 text-gray-500 font-semibold">OR CONTINUE WITH</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Button
                variant="outline"
                type="button"
                disabled
                className="border-2 border-gray-300 text-gray-700 hover:bg-gray-50 rounded-2xl h-12 bg-white transition-colors font-semibold flex items-center justify-center gap-2 text-sm"
              >
                <span className="text-lg font-bold text-blue-600">G</span>
                <span>Google</span>
              </Button>
              <Button
                variant="outline"
                type="button"
                disabled
                className="border-2 border-gray-300 text-gray-700 hover:bg-gray-50 rounded-2xl h-12 bg-white transition-colors font-semibold flex items-center justify-center gap-2 text-sm"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="7" height="7" />
                  <rect x="14" y="3" width="7" height="7" />
                  <rect x="14" y="14" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                </svg>
                <span>Microsoft</span>
              </Button>
            </div>
          </CardContent>

          <div className="border-t border-gray-200 px-6 py-4 bg-gray-50 rounded-b-3xl">
            <div className="text-center text-sm text-gray-600">
              <span className="font-medium block mb-3">Other Access Methods:</span>
              <div className="flex justify-center gap-3 flex-wrap">
                <Link
                  href="/login/admin"
                  className="text-blue-600 hover:text-blue-700 font-medium hover:underline transition-colors"
                >
                  Admin Login
                </Link>
                <span className="hidden text-gray-400 sm:inline">•</span>
                <Link
                  href="/login/superadmin"
                  className="text-purple-600 hover:text-purple-700 font-medium hover:underline transition-colors"
                >
                  Superadmin Login
                </Link>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Dialog open={showChangePassword} onOpenChange={setShowChangePassword}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md bg-white border border-gray-200 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-gray-900 text-xl">Change Your Password</DialogTitle>
            <DialogDescription className="text-gray-600">
              {tempAuthData?.user.mustChangePassword
                ? "You must change your password before continuing."
                : "Enter your current password and set a new one."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {passwordError && (
              <Alert variant="destructive" className="bg-red-50 border-red-200">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-red-700">{passwordError}</AlertDescription>
              </Alert>
            )}

            {!tempAuthData?.user.mustChangePassword && (
              <div className="space-y-2">
                <Label htmlFor="currentPassword" className="text-gray-700 font-semibold">
                  Current Password
                </Label>
                <div className="relative">
                  <Input
                    id="currentPassword"
                    type={showCurrentPassword ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="pr-10 bg-white border-2 border-gray-200 text-gray-900 rounded-lg focus:border-pink-500"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="newPassword" className="text-gray-700 font-semibold">
                New Password
              </Label>
              <div className="relative">
                <Input
                  id="newPassword"
                  type={showNewPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="pr-10 bg-white border-2 border-gray-200 text-gray-900 rounded-lg focus:border-pink-500"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-gray-700 font-semibold">
                Confirm New Password
              </Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="pr-10 bg-white border-2 border-gray-200 text-gray-900 rounded-lg focus:border-pink-500"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row sm:space-x-0">
            <Button
              variant="outline"
              onClick={() => {
                setShowChangePassword(false)
                setPasswordError("")
              }}
              disabled={changePasswordLoading}
              className="w-full border-gray-300 text-gray-700 hover:bg-gray-100 sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              onClick={handlePasswordChange}
              disabled={changePasswordLoading || !newPassword || !confirmPassword}
              className="w-full bg-gradient-to-r from-pink-500 to-pink-600 text-white hover:from-pink-600 hover:to-pink-700 sm:w-auto"
            >
              {changePasswordLoading ? (
                <div className="flex items-center">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2" />
                  Updating...
                </div>
              ) : (
                "Update Password"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
