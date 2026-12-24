"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { apiClient } from "@/lib/api/client"
import { toast } from "sonner"

interface ChangePasswordFormProps {
  isFirstLogin?: boolean // Set true when mustChangePassword is true
  onSuccess?: () => void
}

const firstLoginPasswordSchema = z
  .object({
    newPassword: z.string().min(6, "Password must be at least 6 characters long"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })

const regularPasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(6, "Password must be at least 6 characters long"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })

type FirstLoginFormData = z.infer<typeof firstLoginPasswordSchema>
type RegularFormData = z.infer<typeof regularPasswordSchema>
type FormData = FirstLoginFormData | RegularFormData

export function ChangePasswordForm({ isFirstLogin = false, onSuccess }: ChangePasswordFormProps) {
  const [isLoading, setIsLoading] = useState(false)

  const schema = isFirstLogin ? firstLoginPasswordSchema : regularPasswordSchema

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  })

  const onSubmit = async (data: FormData) => {
    setIsLoading(true)
    try {
      const payload = isFirstLogin
        ? {
            newPassword: (data as FirstLoginFormData).newPassword,
          }
        : {
            currentPassword: (data as RegularFormData).currentPassword,
            newPassword: (data as RegularFormData).newPassword,
          }

      const response = await apiClient.post("/api/auth/change-password", payload)

      if (response.success) {
        toast.success("Password changed successfully!")
        form.reset()
        onSuccess?.()
      } else {
        toast.error(response.error?.message || "Failed to change password")
      }
    } catch (error) {
      console.error("Password change error:", error)
      toast.error("An error occurred while changing password")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="w-full max-w-md">
      {isFirstLogin && (
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md text-sm text-blue-700">
          Please set a new password to continue.
        </div>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {!isFirstLogin && (
            <FormField
              control={form.control}
              name="currentPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Current Password</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="Enter your current password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          <FormField
            control={form.control}
            name="newPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New Password</FormLabel>
                <FormControl>
                  <Input type="password" placeholder="Enter your new password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Confirm New Password</FormLabel>
                <FormControl>
                  <Input type="password" placeholder="Confirm your new password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" disabled={isLoading} className="w-full">
            {isLoading ? "Changing Password..." : "Change Password"}
          </Button>
        </form>
      </Form>
    </div>
  )
}
