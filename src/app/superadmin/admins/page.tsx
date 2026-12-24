"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { SuperadminLayout } from "@/components/superadmin-layout"
import { apiClient } from "@/lib/api/client"

import { useToast } from "@/hooks/use-toast"
import { ToastAction } from "@/components/ui/toast"
import { Search, UserPlus } from "lucide-react"
import type React from "react"

import { useState, useEffect } from "react"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

interface Admin {
  id: string
  name: string
  email: string
  role?: "ADMIN" | "SUPERADMIN"
  phone?: string
  section?: string | null
  status?: string
  faculty?: string
  department?: string
  createdAt: string
}

export default function SuperadminAdminsPage() {
  const { toast } = useToast()
  const [admins, setAdmins] = useState<Admin[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    section: "",
    status: "active" as "active" | "inactive",
  })
  const [isCreating, setIsCreating] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [editData, setEditData] = useState<{ id: string; name: string; role: "ADMIN" | "SUPERADMIN"; section: string; status: "active" | "inactive"; phone?: string } | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    async function fetchAdmins() {
      setLoading(true)
      const response = await apiClient.get("/api/superadmin/admins")

      if (response.success && response.data) {
        const adminsData = Array.isArray(response.data) ? response.data : []
        setAdmins(adminsData)
      }
      setLoading(false)
    }

    fetchAdmins()
  }, [])

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)
    if (!formData.name.trim() || !formData.email.trim() || !formData.password.trim()) {
      setFormError("Name, email and password are required")
      return
    }
    const emailOk = /.+@.+\..+/.test(formData.email)
    if (!emailOk) {
      setFormError("Please enter a valid email address")
      return
    }
    if (formData.password.length < 8) {
      setFormError("Password must be at least 8 characters")
      return
    }

    setIsCreating(true)
    const response = await apiClient.post("/api/superadmin/admins", { name: formData.name, email: formData.email, phone: formData.phone, password: formData.password, section: formData.section, status: formData.status })
    if (response.success) {
      toast({ title: "Success", description: "Admin created successfully" })
      setIsDialogOpen(false)
      setFormData({ name: "", email: "", phone: "", password: "", section: "", status: "active" })
      const refreshResponse = await apiClient.get("/api/superadmin/admins")
      if (refreshResponse.success && refreshResponse.data) {
        const refreshData = Array.isArray(refreshResponse.data) ? refreshResponse.data : []
        setAdmins(refreshData)
      }
    } else {
      const code = response.error?.code
      let msg = response.error?.message || "Failed to create admin"
      if (code === "EMAIL_EXISTS") msg = "Email already exists"
      if (code === "PHONE_EXISTS") msg = "Phone number already exists"
      if (code === "WEAK_PASSWORD") msg = response.error?.message || "Password is too weak"
      setFormError(msg)
      toast({ title: "Error", description: msg, variant: "destructive" })
    }
    setIsCreating(false)
  }

  const filteredAdmins = admins.filter(
    (admin) =>
      admin.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      admin.email.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  async function handleDeleteAdmin(id: string) {
    const t = toast({
      title: "Delete admin?",
      description: "This also deletes the linked user.",
      action: (
        <ToastAction altText="Delete" onClick={async () => {
          setDeletingId(id)
          try {
            const res = await apiClient.delete(`/api/superadmin/admins/${id}`)
            if (res.success) {
              setAdmins((prev) => prev.filter((a) => a.id !== id))
              toast({ title: "Deleted", description: "Admin deleted successfully" })
            } else {
              toast({ title: "Error", description: res.error?.message || "Failed to delete admin", variant: "destructive" })
            }
          } finally {
            setDeletingId(null)
          }
        }}>Delete</ToastAction>
      ),
    })
  }

  function openEdit(admin: Admin) {
    setEditData({ id: admin.id, name: admin.name, role: admin.role === "SUPERADMIN" ? "SUPERADMIN" : "ADMIN", section: admin.section || "", status: (admin.status === "inactive" ? "inactive" : "active"), phone: admin.phone })
    setEditOpen(true)
  }

 async function handleUpdateAdmin(e: React.FormEvent) {
  e.preventDefault()
  if (!editData) return

  const res = await apiClient.put(`/api/superadmin/admins/${editData.id}`, {
    name: editData.name,
    role: editData.role,
    section: editData.section,
    status: editData.status,
    phone: editData.phone,
  })

  if (res.success) {
    setAdmins((prev) =>
      prev.map((a) => (a.id === editData.id ? { ...a, name: editData.name, role: editData.role, section: editData.section, status: editData.status, phone: editData.phone } : a)),
    )
    setEditOpen(false)
    setEditData(null)

    toast({
      title: "Updated",
      description: "Admin updated successfully",
    })
  } else {
    toast({
      title: "Error",
      description: res.error?.message || "Failed to update admin",
      variant: "destructive",
    })
  }
}


  if (loading) {
    return (
      <ProtectedRoute allowedRoles={["SUPERADMIN"]}>
        <SuperadminLayout>
          <div className="flex items-center justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        </SuperadminLayout>
      </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute allowedRoles={["SUPERADMIN"]}>
      <SuperadminLayout>
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Admins</h1>
              <p className="text-muted-foreground">Manage system administrators</p>
            </div>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <UserPlus className="mr-2 h-4 w-4" />
                  Add Admin
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Admin</DialogTitle>
                  <DialogDescription>Add a new administrator to the system</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleCreateAdmin} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Full Name</Label>
                    <Input
                      id="name"
                      placeholder="John Doe"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      disabled={isCreating}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="admin@university.edu"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      disabled={isCreating}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone</Label>
                    <Input
                      id="phone"
                      placeholder="e.g., 063445566"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      disabled={isCreating}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder="Temporary password"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      disabled={isCreating}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="section">Section</Label>
                    <Input
                      id="section"
                      placeholder="e.g., Finance, Academic, ICT"
                      value={formData.section}
                      onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                      disabled={isCreating}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="status">Status</Label>
                    <Select
                      value={formData.status}
                      onValueChange={(v: "active" | "inactive") => setFormData({ ...formData, status: v })}
                    >
                      <SelectTrigger id="status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {formError && (
                    <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded px-3 py-2">
                      {formError}
                    </div>
                  )}
                  <Button type="submit" className="w-full" disabled={isCreating}>
                    {isCreating ? "Creating..." : "Create Admin"}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {/* Search */}
          <Card>
            <CardContent className="pt-6">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search admins..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </CardContent>
          </Card>

          {/* Admins Table */}
          <Card>
            <CardHeader>
              <CardTitle>Administrator List</CardTitle>
              <CardDescription>
                Showing {filteredAdmins.length} of {admins.length} admins
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border">
                <table className="w-full">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-medium text-foreground">#</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-foreground">Name</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-foreground">Email</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-foreground">Phone</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-foreground">Role</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-foreground">Section</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-foreground">Status</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredAdmins.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">
                          No admins found
                        </td>
                      </tr>
                    ) : (
                      filteredAdmins.map((admin, idx) => (
                        <tr key={admin.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 text-sm text-muted-foreground">{idx + 1}</td>
                          <td className="px-4 py-3 text-sm font-medium text-foreground">{admin.name}</td>
                          <td className="px-4 py-3 text-sm text-muted-foreground">{admin.email}</td>
                          <td className="px-4 py-3 text-sm text-muted-foreground">{admin.phone || "—"}</td>
                          <td className="px-4 py-3 text-sm text-muted-foreground">{admin.role ?? "ADMIN"}</td>
                          <td className="px-4 py-3 text-sm text-muted-foreground">{admin.section || "—"}</td>
                          <td className="px-4 py-3">
                            <Badge variant={admin.status === "inactive" ? "destructive" : "default"}>{admin.status === "inactive" ? "Inactive" : "Active"}</Badge>
                          </td>
                          <td className="px-4 py-3 space-x-2">
                            <Button variant="ghost" size="sm" onClick={() => openEdit(admin)}>
                              Edit
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => handleDeleteAdmin(admin.id)}
                              disabled={deletingId === admin.id}
                            >
                              {deletingId === admin.id ? "Deleting..." : "Delete"}
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Edit Admin Dialog */}
          <Dialog open={editOpen} onOpenChange={setEditOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit Admin</DialogTitle>
                <DialogDescription>Update admin section, status, and role</DialogDescription>
              </DialogHeader>
              {editData && (
                <form onSubmit={handleUpdateAdmin} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-name">Full Name</Label>
                    <Input
                      id="edit-name"
                      value={editData.name}
                      onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-section">Section</Label>
                    <Input
                      id="edit-section"
                      value={editData.section}
                      onChange={(e) => setEditData({ ...editData, section: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-status">Status</Label>
                    <Select
                      value={editData.status}
                      onValueChange={(v: "active" | "inactive") => setEditData({ ...editData, status: v })}
                    >
                      <SelectTrigger id="edit-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-role">Role</Label>
                    <Select
                      value={editData.role}
                      onValueChange={(v: "ADMIN" | "SUPERADMIN") => setEditData({ ...editData, role: v })}
                    >
                      <SelectTrigger id="edit-role">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ADMIN">ADMIN</SelectItem>
                        <SelectItem value="SUPERADMIN">SUPERADMIN</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button type="submit" className="w-full">
                    Save Changes
                  </Button>
                </form>
              )}
            </DialogContent>
          </Dialog>
        </div>
      </SuperadminLayout>
    </ProtectedRoute>
  )
}
