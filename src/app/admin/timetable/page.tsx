"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { AdminLayout } from "@/components/admin-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AdminTimetableManager } from "@/components/admin-timetable-manager"

export default function AdminTimetablePage() {
  return (
    <ProtectedRoute allowedRoles={["ADMIN" , "SUPERADMIN"]}>
      <AdminLayout>
        <div className="p-6 space-y-6">
          <Card className="bg-white shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-semibold">Timetable Management</CardTitle>
            </CardHeader>
            <CardContent>
              <AdminTimetableManager />
            </CardContent>
          </Card>
        </div>
      </AdminLayout>
    </ProtectedRoute>
  )
}

