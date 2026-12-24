"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { SuperadminLayout } from "@/components/superadmin-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SuperadminTimetableManager } from "@/components/superadmin-timetable-manager"

export default function SuperadminTimetablePage() {
  return (
    <ProtectedRoute allowedRoles={["SUPERADMIN"]}>
      <SuperadminLayout>
        <div className="p-6 space-y-6">
          <Card className="bg-white shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-semibold">Timetable Management</CardTitle>
            </CardHeader>
            <CardContent>
              <SuperadminTimetableManager />
            </CardContent>
          </Card>
        </div>
      </SuperadminLayout>
    </ProtectedRoute>
  )
}

