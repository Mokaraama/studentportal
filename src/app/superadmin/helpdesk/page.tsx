"use client"

import { ProtectedRoute } from "@/components/protected-route"
import SuperadminHelpdeskInterface from "@/components/superadmin-helpdesk-interface"

export default function SuperadminHelpdeskPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPERADMIN"]}>
      <div className="container mx-auto py-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">Helpdesk</h1>
          <p className="text-muted-foreground">Manage conversations with administrators</p>
        </div>
        <SuperadminHelpdeskInterface />
      </div>
    </ProtectedRoute>
  )
}