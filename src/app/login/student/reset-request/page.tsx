"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ArrowLeft, GraduationCap, Phone, Eye, EyeOff, Lock, Check } from "lucide-react"
import { useToast } from "@/components/ui/use-toast"

export default function StudentPasswordResetPage() {
  const router = useRouter()
  const { toast } = useToast()

  const [step, setStep] = useState<1 | 2>(1)
  const [phone, setPhone] = useState("")
  const [studentCode, setStudentCode] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!phone.trim() || !studentCode.trim()) {
      setError("Please fill all required fields.")
      return
    }

    setLoading(true)
    try {
      const res = await fetch("/api/public/student-password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          phone: phone.trim(),
          studentCode: studentCode.trim(),
        }),
      })

      const json = await res.json().catch(() => null)

      if (!res.ok || !json?.success) {
        const message = json?.error || "Verification failed. Please check your details."
        setError(message)
        toast({ title: "Verification Failed", description: message, variant: "destructive" })
        return
      }

      toast({
        title: "Identity Verified",
        description: "Please enter your new password.",
        variant: "default",
      })
      setStep(2)
    } catch {
      const message = "An unexpected error occurred. Please try again."
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!newPassword || !confirmPassword) {
      setError("Please enter your new password.")
      return
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.")
      return
    }

    setLoading(true)
    try {
      const res = await fetch("/api/public/student-password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset",
          phone: phone.trim(),
          studentCode: studentCode.trim(),
          newPassword: newPassword,
        }),
      })

      const json = await res.json().catch(() => null)

      if (!res.ok || !json?.success) {
        const message = json?.error || "Failed to reset password."
        setError(message)
        toast({ title: "Reset Failed", description: message, variant: "destructive" })
        return
      }

      toast({
        title: "Password Reset Successful",
        description: "You can now login with your new password.",
        variant: "default",
      })
      
      router.push("/login/student")
    } catch {
      const message = "An unexpected error occurred. Please try again."
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/30 to-purple-50/30 p-4 sm:p-6">
      <div className="w-full max-w-lg">
        <Card className="bg-white/90 backdrop-blur-sm border-2 border-slate-200/60 shadow-2xl rounded-3xl overflow-hidden">
           <button
            onClick={() => {
                if (step === 2) {
                    setStep(1);
                    setError(null);
                } else {
                    router.push("/login/student");
                }
            }}
            className="absolute top-6 left-6 z-10 h-10 w-10 rounded-full bg-white/80 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-800 hover:bg-white hover:shadow-md transition-all duration-200"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <CardHeader className="relative space-y-4 pt-12 pb-6 text-center bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-pink-500/10 border-b border-slate-200/40">
            <div className="flex justify-center">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg">
                <GraduationCap className="w-8 h-8 text-white" />
              </div>
            </div>
            <div className="space-y-2">
              <CardTitle className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                {step === 1 ? "Reset Verification" : "Create New Password"}
              </CardTitle>
              <CardDescription className="text-slate-600 text-sm">
                {step === 1 
                  ? "Enter your registered phone and student card number"
                  : "Enter your new password to complete the reset"}
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="p-6 sm:p-8">
            {error && (
              <Alert variant="destructive" className="mb-6 bg-red-50 border-red-200 rounded-xl">
                <AlertDescription className="text-red-700 text-sm">{error}</AlertDescription>
              </Alert>
            )}

            {step === 1 ? (
                <form onSubmit={handleVerify} className="space-y-6">
                    <div className="space-y-2">
                        <Label htmlFor="phone" className="text-slate-700 text-sm font-semibold flex items-center gap-2">
                            <Phone className="h-4 w-4 text-blue-500" />
                            Registered Phone Number
                        </Label>
                        <Input
                            id="phone"
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="Enter your registered phone number"
                            className="bg-white border-2 border-slate-200 rounded-xl h-11 focus:border-blue-500 focus:ring-blue-500/20 transition-all duration-200"
                            required
                        />
                    </div>
                    <div className="space-y-2">
                         <Label htmlFor="studentCode" className="text-slate-700 text-sm font-semibold flex items-center gap-2">
                            <GraduationCap className="h-4 w-4 text-blue-500" />
                            Student Card Number
                        </Label>
                        <Input
                            id="studentCode"
                            value={studentCode}
                            onChange={(e) => setStudentCode(e.target.value)}
                            placeholder="e.g. FCIT/25/M023"
                            className="bg-white border-2 border-slate-200 rounded-xl h-11 focus:border-blue-500 focus:ring-blue-500/20 transition-all duration-200"
                            required
                        />
                         <p className="text-xs text-slate-500">
                             Enter exactly as it appears on your card
                         </p>
                    </div>

                     <Button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-semibold h-12 rounded-xl text-base transition-all duration-300 shadow-lg hover:shadow-xl hover:-translate-y-0.5 disabled:opacity-50"
                    >
                        {loading ? "Verifying..." : "Verify Identity"}
                    </Button>
                </form>
            ) : (
                <form onSubmit={handleReset} className="space-y-6">
                     <div className="space-y-2">
                        <Label htmlFor="newPassword" className="text-slate-700 text-sm font-semibold flex items-center gap-2">
                          <Lock className="h-4 w-4 text-blue-500" />
                          New Password
                        </Label>
                        <div className="relative">
                          <Input
                            id="newPassword"
                            type={showPassword ? "text" : "password"}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Enter new password"
                            className="bg-white border-2 border-slate-200 rounded-xl h-11 focus:border-blue-500 focus:ring-blue-500/20 transition-all duration-200 pr-12"
                            required
                            minLength={6}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors duration-200"
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="confirmPassword" className="text-slate-700 text-sm font-semibold flex items-center gap-2">
                          <Check className="h-4 w-4 text-blue-500" />
                          Confirm Password
                        </Label>
                         <div className="relative">
                          <Input
                            id="confirmPassword"
                            type={showPassword ? "text" : "password"}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Confirm new password"
                            className="bg-white border-2 border-slate-200 rounded-xl h-11 focus:border-blue-500 focus:ring-blue-500/20 transition-all duration-200 pr-12"
                            required
                             minLength={6}
                          />
                        </div>
                      </div>

                       <Button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white font-semibold h-12 rounded-xl text-base transition-all duration-300 shadow-lg hover:shadow-xl hover:-translate-y-0.5 disabled:opacity-50"
                    >
                        {loading ? "Resetting..." : "Reset Password"}
                    </Button>
                </form>
            )}

             <div className="mt-6 text-center">
              <button
                onClick={() => router.push("/login/student")}
                className="text-sm text-slate-600 hover:text-slate-800 transition-colors duration-200"
              >
                Return to Login
              </button>
            </div>

          </CardContent>
        </Card>
      </div>
    </div>
  )
}
