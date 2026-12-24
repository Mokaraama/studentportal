"use client"

import type React from "react"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { apiClient } from "@/lib/api/client"

export default function ResetPasswordPage() {
  const [studentCode, setStudentCode] = useState("")
  const [phone, setPhone] = useState("")
  const [code, setCode] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [step, setStep] = useState<"request" | "verify" | "complete">("request")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [loading, setLoading] = useState(false)
  const [resetSessionId, setResetSessionId] = useState("")

  async function requestCode(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSuccess("")

    if (!studentCode.trim() || !phone.trim()) {
      setError("Student code and phone are required")
      return
    }

    setLoading(true)
    try {
      const response = await apiClient.post("/api/public/password-reset/request", {
        studentCode,
        phone,
      })
      if (!response.success) {
        setError(response.error?.message || "Failed to send code")
      } else {
        setSuccess("If details are correct, a code has been sent to your phone.")
        setStep("verify")
      }
    } catch {
      setError("An error occurred. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSuccess("")
    if (!code.trim() || code.length !== 6) {
      setError("Enter the 6-digit code")
      return
    }
    setLoading(true)
    try {
      const response = await apiClient.post<{ resetSessionId: string }>("/api/public/password-reset/verify", {
        studentCode,
        phone,
        code,
      })
      if (!response.success || !response.data) {
        setError(response.error?.message || "Invalid code")
      } else {
        setResetSessionId(response.data.resetSessionId)
        setSuccess("Code verified. You can set a new password now.")
        setStep("complete")
      }
    } catch {
      setError("An error occurred. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  async function completeReset(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSuccess("")
    if (newPassword.length < 10) {
      setError("Password must be at least 10 characters")
      return
    }
    setLoading(true)
    try {
      const response = await apiClient.post("/api/public/password-reset/complete", {
        resetSessionId,
        newPassword,
      })
      if (!response.success) {
        setError(response.error?.message || "Failed to reset password")
      } else {
        setSuccess("Password reset successfully. You can now log in.")
      }
    } catch {
      setError("An error occurred. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary/5 via-background to-accent/5 p-4 sm:p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-2xl font-bold">Reset Password</CardTitle>
          <CardDescription>Use your student code and phone to reset via SMS code</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 p-4 sm:p-6">
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {success && (
            <Alert className="mb-4">
              <AlertDescription>{success}</AlertDescription>
            </Alert>
          )}

          {step === "request" && (
            <form onSubmit={requestCode} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="studentCode">Student Code</Label>
                <Input
                  id="studentCode"
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  placeholder="FCIT/25/M023"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Registered phone"
                />
              </div>
              <Button type="submit" className="h-11 w-full" disabled={loading}>
                {loading ? "Sending..." : "Send Code"}
              </Button>
            </form>
          )}

          {step === "verify" && (
            <form onSubmit={verifyCode} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="code">Verification Code</Label>
                <Input
                  id="code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="6-digit code"
                  maxLength={6}
                />
              </div>
              <Button type="submit" className="h-11 w-full" disabled={loading}>
                {loading ? "Verifying..." : "Verify"}
              </Button>
            </form>
          )}

          {step === "complete" && (
            <form onSubmit={completeReset} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="newPassword">New Password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 10 characters"
                />
              </div>
              <Button type="submit" className="h-11 w-full" disabled={loading}>
                {loading ? "Saving..." : "Set New Password"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
