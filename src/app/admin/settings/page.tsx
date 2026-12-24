"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { format } from "date-fns"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  User,
  Shield,
  Eye,
  EyeOff,
  Settings,
  ArrowLeft,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Key,
  Users,
} from "lucide-react"
import { apiClient } from "@/lib/api/client"
// import zxcvbn from "zxcvbn"
import { Badge } from "@/components/ui/badge"

// Move interface outside component
interface AdminData {
  id: string
  email: string
  name: string
  role: string
  isActive?: boolean
  createdAt: string
  updatedAt: string
  user?: {
    email: string
    isActive: boolean
    createdAt: string
    updatedAt: string
  }
}

export default function AdminSettingsPage() {
  const { toast } = useToast()
  const router = useRouter()

  const [adminData, setAdminData] = useState<AdminData | null>(null)
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })
  // const [passwordStrength, setPasswordStrength] = useState(0)
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [passwordError, setPasswordError] = useState("")

  const [studentPasswordData, setStudentPasswordData] = useState({
    studentCode: "",
    newPassword: "",
    confirmPassword: "",
  })
  const [studentPasswordError, setStudentPasswordError] = useState("")
  const [showStudentNewPassword, setShowStudentNewPassword] = useState(false)
  const [showStudentConfirmPassword, setShowStudentConfirmPassword] = useState(false)

  useEffect(() => {
    const fetchAdminData = async () => {
      try {
        const response = await apiClient.get<AdminData>("/api/admin/profile")

        if (!response.success || !response.data) {
          throw new Error(response.error?.message || "Failed to fetch admin data")
        }

        const d = response.data
        setAdminData({
          id: d.id,
          email: d.user?.email ?? d.email ?? "", // Handle both structures
          name: d.name ?? "",
          role: "ADMIN",
          isActive: d.user?.isActive ?? d.isActive ?? undefined,
          createdAt: d.user?.createdAt ?? d.createdAt ?? "",
          updatedAt: d.user?.updatedAt ?? d.updatedAt ?? "",
          user: d.user // Keep the user object for detailed access
        })
      } catch (error) {
        let errorMessage = "Failed to load your profile data"
        if (error instanceof Error) {
          errorMessage = error.message
        }
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    fetchAdminData()
  }, [toast])

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError("")
    setUpdating(true)

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError("New passwords do not match")
      setUpdating(false)
      return
    }

    if (passwordData.newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters long")
      setUpdating(false)
      return
    }

    if (!passwordData.currentPassword) {
      setPasswordError("Current password is required")
      setUpdating(false)
      return
    }

    try {
      const payload = {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      }

      const response = await apiClient.post("/api/admin/change-password", payload)

      if (!response.success) {
        throw new Error(response.error?.message || "Failed to change password")
      }

      toast({
        title: "Success",
        description: "Password changed successfully. Please log in again.",
      })

      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      })

      setTimeout(() => {
        router.push("/login/admin")
      }, 2000)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to change password"
      setPasswordError(errorMessage)
    } finally {
      setUpdating(false)
    }
  }

  const handleStudentPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setStudentPasswordError("")
    setUpdating(true)

    if (studentPasswordData.newPassword !== studentPasswordData.confirmPassword) {
      setStudentPasswordError("New passwords do not match")
      setUpdating(false)
      return
    }

    if (studentPasswordData.newPassword.length < 6) {
      setStudentPasswordError("Password must be at least 6 characters long")
      setUpdating(false)
      return
    }

    try {
      const response = await apiClient.post("/api/admin/students/reset-password", {
        studentCode: studentPasswordData.studentCode,
        newPassword: studentPasswordData.newPassword,
      })

      if (!response.success) {
        throw new Error(response.error?.message || "Failed to reset student passwords")
      }

      toast({
        title: "Success",
        description: "Student passwords reset successfully.",
      })

      setStudentPasswordData({
        studentCode: "",
        newPassword: "",
        confirmPassword: "",
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to reset student passwords"
      setStudentPasswordError(errorMessage)
    } finally {
      setUpdating(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading admin settings...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Fixed Header */}
      <div className="sticky top-0 z-40 bg-white/80 backdrop-blur-lg border-b border-gray-200">
        <div className="container mx-auto py-4 px-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                onClick={() => router.back()}
                className="flex items-center gap-2 border-gray-300 hover:border-gray-400 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                Go Back
              </Button>
              <div className="flex items-center gap-3">
                <div className="p-3 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl shadow-lg">
                  <Settings className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">Admin Settings</h1>
                  <p className="text-gray-600">Manage your profile and student accounts</p>
                </div>
              </div>
            </div>
            <Badge variant="secondary" className="bg-indigo-100 text-indigo-800 border-0 px-3 py-1">
              Administrator
            </Badge>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto py-8 px-6">
        <Tabs defaultValue="profile" className="space-y-8">
          <TabsList className="grid w-full grid-cols-3 lg:grid-cols-3 gap-2 p-1 bg-slate-100 rounded-xl">
            <TabsTrigger
              value="profile"
              className="flex items-center gap-2 data-[state=active]:bg-white data-[state=active]:shadow-sm rounded-lg"
            >
              <User className="h-4 w-4" />
              <span>Profile</span>
            </TabsTrigger>
            <TabsTrigger
              value="password"
              className="flex items-center gap-2 data-[state=active]:bg-white data-[state=active]:shadow-sm rounded-lg"
            >
              <Key className="h-4 w-4" />
              <span>Password</span>
            </TabsTrigger>
            <TabsTrigger
              value="student-password"
              className="flex items-center gap-2 data-[state=active]:bg-white data-[state=active]:shadow-sm rounded-lg"
            >
              <Users className="h-4 w-4" />
              <span>Student Passwords</span>
            </TabsTrigger>
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile" className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Personal Information */}
              <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-lg">
                <CardHeader className="pb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-100 rounded-lg">
                      <User className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <CardTitle className="text-xl">Personal Information</CardTitle>
                      <CardDescription>Your personal details and account information</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">Full Name</Label>
                      <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <div className="font-semibold text-gray-900">{adminData?.name || 'N/A'}</div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">Email Address</Label>
                      <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <div className="font-semibold text-gray-900">{adminData?.email || adminData?.user?.email || 'N/A'}</div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Account Information */}
              <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-lg">
                <CardHeader className="pb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-100 rounded-lg">
                      <Shield className="h-5 w-5 text-green-600" />
                    </div>
                    <div>
                      <CardTitle className="text-xl">Account Information</CardTitle>
                      <CardDescription>Your account status and details</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">Role</Label>
                      <Badge className="bg-purple-100 text-purple-800 hover:bg-purple-200 border-0 px-3 py-1">
                        Administrator
                      </Badge>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">Account Status</Label>
                      <div className="flex items-center gap-2">
                        {(adminData?.isActive || adminData?.user?.isActive) ? (
                          <>
                            <CheckCircle className="h-4 w-4 text-green-500" />
                            <Badge className="bg-green-100 text-green-800 hover:bg-green-200 border-0">Active</Badge>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="h-4 w-4 text-red-500" />
                            <Badge variant="destructive" className="border-0">
                              Inactive
                            </Badge>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">Account Created</Label>
                      <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <div className="font-semibold text-gray-900">
                          {(() => {
                            const createdAt = adminData?.createdAt || adminData?.user?.createdAt
                            return createdAt ? format(new Date(createdAt), "PPpp") : "N/A"
                          })()}
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700">Last Updated</Label>
                      <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <div className="font-semibold text-gray-900">
                          {(() => {
                            const updatedAt = adminData?.updatedAt || adminData?.user?.updatedAt
                            return updatedAt ? format(new Date(updatedAt), "PPpp") : "N/A"
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Password Tab */}
          <TabsContent value="password">
            <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-lg max-w-4xl mx-auto">
              <CardHeader className="pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-orange-100 rounded-lg">
                    <Key className="h-5 w-5 text-orange-600" />
                  </div>
                  <div>
                    <CardTitle className="text-xl">Change Password</CardTitle>
                    <CardDescription>Update your password securely</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={handlePasswordChange} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Current Password */}
                    <div className="space-y-3">
                      <Label htmlFor="currentPassword" className="text-sm font-medium">
                        Current Password
                      </Label>
                      <div className="relative">
                        <Input
                          id="currentPassword"
                          type={showCurrentPassword ? "text" : "password"}
                          value={passwordData.currentPassword}
                          onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                          required
                          className="h-11 pr-10 border-gray-300 focus:border-blue-500"
                          placeholder="Enter current password"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-0 top-0 h-full px-3 hover:bg-transparent text-gray-500"
                          onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        >
                          {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>

                    {/* New Password */}
                    <div className="space-y-3">
                      <Label htmlFor="newPassword" className="text-sm font-medium">
                        New Password
                      </Label>
                      <div className="relative">
                        <Input
                          id="newPassword"
                          type={showNewPassword ? "text" : "password"}
                          value={passwordData.newPassword}
                          onChange={(e) =>
                            setPasswordData({ ...passwordData, newPassword: e.target.value })
                          }
                          required
                          className="pr-10"
                          placeholder="Enter new password"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-0 top-0 h-full px-3 hover:bg-transparent text-gray-500"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                        >
                          {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>

                    </div>

                    {/* Confirm Password */}
                    <div className="space-y-3">
                      <Label htmlFor="confirmPassword" className="text-sm font-medium">
                        Confirm Password
                      </Label>
                      <div className="relative">
                        <Input
                          id="confirmPassword"
                          type={showConfirmPassword ? "text" : "password"}
                          value={passwordData.confirmPassword}
                          onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                          required
                          className="h-11 pr-10 border-gray-300 focus:border-blue-500"
                          placeholder="Confirm new password"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-0 top-0 h-full px-3 hover:bg-transparent text-gray-500"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        >
                          {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {passwordError && (
                    <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                      <AlertCircle className="h-4 w-4 text-red-500" />
                      <p className="text-red-700 text-sm">{passwordError}</p>
                    </div>
                  )}

                  <div className="flex justify-end pt-4">
                    <Button
                      type="submit"
                      size="lg"
                      disabled={updating}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-8"
                    >
                      {updating ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin mr-2" />
                          Updating...
                        </>
                      ) : (
                        "Change Password"
                      )}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="student-password">
            <Card>
              <CardHeader>
                <CardTitle>Reset Student Password</CardTitle>
                <CardDescription>
                  {"Reset a specific student's password by student code."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleStudentPasswordReset} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Student Code */}
                    <div className="space-y-3 md:col-span-2">
                      <Label htmlFor="studentCode" className="text-sm font-medium">
                        Student Code
                      </Label>
                      <Input
                        id="studentCode"
                        type="text"
                        value={studentPasswordData.studentCode}
                        onChange={(e) => setStudentPasswordData({ ...studentPasswordData, studentCode: e.target.value })}
                        required
                        className="h-11"
                        placeholder="e.g., FCIT/25/M001"
                      />
                    </div>
                  </div>

                  {/* New Password */}
                  <div className="space-y-3">
                    <Label htmlFor="studentNewPassword" className="text-sm font-medium">
                      New Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="studentNewPassword"
                        type={showStudentNewPassword ? "text" : "password"}
                        value={studentPasswordData.newPassword}
                        onChange={(e) => setStudentPasswordData({ ...studentPasswordData, newPassword: e.target.value })}
                        required
                        className="h-11 pr-10"
                        placeholder="Enter new password"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full px-3 hover:bg-transparent text-gray-500"
                        onClick={() => setShowStudentNewPassword(!showStudentNewPassword)}
                      >
                        {showStudentNewPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* Confirm Password */}
                  <div className="space-y-3">
                    <Label htmlFor="studentConfirmPassword" className="text-sm font-medium">
                      Confirm Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="studentConfirmPassword"
                        type={showStudentConfirmPassword ? "text" : "password"}
                        value={studentPasswordData.confirmPassword}
                        onChange={(e) => setStudentPasswordData({
                          ...studentPasswordData,
                          confirmPassword: e.target.value,
                        })
                        }
                        required
                        className="h-11 pr-10"
                        placeholder="Confirm new password"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full px-3 hover:bg-transparent text-gray-500"
                        onClick={() => setShowStudentConfirmPassword(!showStudentConfirmPassword)}
                      >
                        {showStudentConfirmPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {studentPasswordError && (
                    <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                      <AlertCircle className="h-4 w-4 text-red-500" />
                      <p className="text-red-700 text-sm">{studentPasswordError}</p>
                    </div>
                  )}

                  <div className="flex justify-end pt-4">
                    <Button
                      type="submit"
                      size="lg"
                      disabled={updating}
                      className="bg-purple-600 hover:bg-purple-700 text-white px-8"
                    >
                      {updating ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin mr-2" />
                          Resetting...
                        </>
                      ) : (
                        "Reset Student Password"
                      )}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
