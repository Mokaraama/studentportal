"use client"

import { ProtectedRoute } from "@/components/protected-route"
import ManageDepartments from "@/app/admin/departments/page"

export default function SuperadminDepartmentsPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPERADMIN"]}>
      <ManageDepartments />
    </ProtectedRoute>
  )
}