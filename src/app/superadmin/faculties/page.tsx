"use client"

import { ProtectedRoute } from "@/components/protected-route"
import ManageFacultiesPage from "@/app/admin/faculties/page"

export default function SuperadminFacultiesPage() {
  return (
    <ProtectedRoute allowedRoles={["SUPERADMIN"]}>
      <ManageFacultiesPage />
    </ProtectedRoute>
  )
}