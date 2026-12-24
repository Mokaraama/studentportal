"use client"

import { ProtectedRoute } from "@/components/protected-route"
import ManageDepartments from "@/app/admin/departments/page"

export default function AdminDepartmentPage() {
  return (
    <ProtectedRoute allowedRoles={["ADMIN", "SUPERADMIN"]}>
      <ManageDepartments />
    </ProtectedRoute>
  )
}