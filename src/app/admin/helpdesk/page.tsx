"use client";

import { useRouter } from "next/navigation";
import { ProtectedRoute } from "@/components/protected-route";
import AdminHelpdeskInterface from "@/components/admin-helpdesk-interface";

export default function AdminHelpdeskPage() {
  const router = useRouter();
  return (
    <ProtectedRoute allowedRoles={["ADMIN", "SUPERADMIN"]}>
      <div className="h-screen">
        <AdminHelpdeskInterface
          showBackButton={true}
          onBack={() => router.push("/admin/dashboard")}
        />
      </div>
    </ProtectedRoute>
  );
}