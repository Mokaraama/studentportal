"use client"

import { useState, useEffect } from "react"
import { useRouter, usePathname } from 'next/navigation'

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, Users, Edit, Trash2, GraduationCap, ArrowLeft } from 'lucide-react'

import { toast } from "sonner"
import { ProtectedRoute } from "@/components/protected-route"
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog"
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DegreeType } from "@prisma/client"
import { apiClient } from "@/lib/api/client"

// Simplified Faculty type matching dashboard format
type Faculty = {
  id: string
  name: string
  displayName: string
  degreeType: DegreeType
}

function ManageFacultiesPageContent() {
  const router = useRouter()
  const pathname = usePathname()
  const isSuperadminRoute = pathname.startsWith("/superadmin")
  const dashboardPath = isSuperadminRoute ? "/superadmin/dashboard" : "/admin/dashboard"
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [filteredFaculties, setFilteredFaculties] = useState<Faculty[]>([])
  const [loading, setLoading] = useState(true)
  const [createFacultyOpen, setCreateFacultyOpen] = useState(false)
  const [editFacultyOpen, setEditFacultyOpen] = useState(false)
  const [deleteFacultyOpen, setDeleteFacultyOpen] = useState(false)
  const [selectedFaculty, setSelectedFaculty] = useState<Faculty | null>(null)
  const [createLoading, setCreateLoading] = useState(false)
  const [editLoading, setEditLoading] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [degreeFilter, setDegreeFilter] = useState<"ALL" | DegreeType>("ALL")
  const [formData, setFormData] = useState({
    name: "",
    displayName: "",
    degreeType: "BACHELOR" as DegreeType,
  })

  // Fetch faculties exactly like dashboard does
  const fetchFaculties = async () => {
    setLoading(true)
    try {
      const response = await apiClient.get<Faculty[]>("/api/public/faculties")

      if (response.success && response.data && Array.isArray(response.data)) {
        setFaculties(response.data)
      } else {
        toast.error("Failed to load faculties")
      }
    } catch {
      toast.error("Failed to load faculties")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    console.log("useEffect called, fetching faculties...")
    fetchFaculties()
  }, [])

  // Filter faculties based on degree type
  useEffect(() => {
    if (degreeFilter === "ALL") {
      setFilteredFaculties(faculties)
    } else {
      setFilteredFaculties(faculties.filter(faculty => faculty.degreeType === degreeFilter))
    }
  }, [faculties, degreeFilter])

  const openCreateFaculty = () => {
    setFormData({ name: "", displayName: "", degreeType: "BACHELOR" })
    setSelectedFaculty(null)
    setCreateFacultyOpen(true)
  }

  const openEditFaculty = (faculty: Faculty) => {
    setFormData({ 
      name: faculty.name, 
      displayName: faculty.displayName, 
      degreeType: faculty.degreeType 
    })
    setSelectedFaculty(faculty)
    setEditFacultyOpen(true)
  }

  const openDeleteFaculty = (faculty: Faculty) => {
    setSelectedFaculty(faculty)
    setDeleteFacultyOpen(true)
  }

  const handleCreateFaculty = async () => {
    if (!formData.name.trim()) {
      toast.error("Faculty name is required")
      return
    }

    if (!formData.displayName.trim()) {
      toast.error("Display name is required")
      return
    }

    setCreateLoading(true)
    try {
      const response = await apiClient.post<Faculty>("/api/faculty/create", {
        name: formData.name.trim(),
        degreeType: formData.degreeType,
        displayName: formData.displayName.trim(),
      })

      if (response.success && response.data) {
        toast.success("Faculty created successfully")
        setCreateFacultyOpen(false)
        fetchFaculties() // Refresh the list
      } else {
        if (response.error?.code === "CONFLICT") {
          toast.error("A faculty with this name already exists")
        } else {
          toast.error(response.error?.message || "Failed to create faculty")
        }
      }
    } catch (error) {
      console.error("Create faculty error:", error)
      toast.error("Failed to create faculty")
    } finally {
      setCreateLoading(false)
    }
  }

  const handleUpdateFaculty = async () => {
    if (!selectedFaculty || !formData.name.trim()) {
      toast.error("Faculty name is required")
      return
    }

    if (!formData.displayName.trim()) {
      toast.error("Display name is required")
      return
    }

    setEditLoading(true)
    try {
      const response = await apiClient.put<Faculty>(`/api/faculty/update/${selectedFaculty.id}`, {
        name: formData.name.trim(),
        degreeType: formData.degreeType,
        displayName: formData.displayName.trim(),
      })

      if (response.success && response.data) {
        toast.success("Faculty updated successfully")
        setEditFacultyOpen(false)
        fetchFaculties() // Refresh the list
      } else {
        if (response.error?.code === "CONFLICT") {
          toast.error("A faculty with this name already exists")
        } else {
          toast.error(response.error?.message || "Failed to update faculty")
        }
      }
    } catch (error) {
      console.error("Update faculty error:", error)
      toast.error("Failed to update faculty")
    } finally {
      setEditLoading(false)
    }
  }

  const handleDeleteFaculty = async () => {
    if (!selectedFaculty) return

    setDeleteLoading(true)
    try {
      const response = await apiClient.delete(`/api/faculty/delete/${selectedFaculty.id}`)

      if (response.success) {
        toast.success("Faculty deleted successfully")
        setDeleteFacultyOpen(false)
        fetchFaculties() // Refresh the list
      } else {
        if (response.error?.code === "CONFLICT") {
          toast.error("Cannot delete faculty with existing dependencies")
        } else {
          toast.error(response.error?.message || "Failed to delete faculty")
        }
      }
    } catch (error) {
      console.error("Delete faculty error:", error)
      toast.error("Failed to delete faculty")
    } finally {
      setDeleteLoading(false)
    }
  }

  const getDegreeBadgeVariant = (degreeType: DegreeType) => {
    return degreeType === "BACHELOR" ? "default" : "secondary"
  }

  const getDegreeDisplayName = (degreeType: DegreeType) => {
    return degreeType === "BACHELOR" ? "Bachelor" : "Master"
  }

  console.log("Faculties state:", faculties)
  console.log("Loading state:", loading)

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => router.push(dashboardPath)}
            className="h-9 w-9"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="space-y-1">
            <h1 className="text-3xl font-bold tracking-tight">Manage Faculties</h1>
            <p className="text-muted-foreground">Create and manage university faculties</p>
          </div>
        </div>
        <Button onClick={openCreateFaculty} className="sm:self-stretch">
          <Plus className="h-4 w-4 mr-2" />
          Create Faculty
        </Button>
      </div>

      {/* Degree Filter Tabs */}
      <Card className="bg-card border-border/50">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm font-medium">Filter by Degree:</span>
            </div>
            <Tabs 
              value={degreeFilter} 
              onValueChange={(value) => setDegreeFilter(value as "ALL" | DegreeType)}
              className="w-full sm:w-auto"
            >
              <TabsList className="grid w-full grid-cols-3 sm:w-auto">
                <TabsTrigger value="ALL">All</TabsTrigger>
                <TabsTrigger value="BACHELOR">Bachelor</TabsTrigger>
                <TabsTrigger value="MASTER">Master</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardContent>
      </Card>

      {/* Faculties List */}
      <Card className="bg-card border-border/50 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="h-5 w-5" />
            Faculty Directory
            <Badge variant="outline" className="ml-2">
              {filteredFaculties.length} {filteredFaculties.length === 1 ? 'faculty' : 'faculties'}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              Loading faculties...
            </div>
          ) : filteredFaculties.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="mx-auto mb-3 h-12 w-12 opacity-50" />
              <p className="font-medium">No faculties found</p>
              <p className="text-sm mt-1">
                {degreeFilter === "ALL" 
                  ? "Get started by creating your first faculty." 
                  : `No ${degreeFilter === "BACHELOR" ? "bachelor" : "master"} faculties found.`
                }
              </p>
              {degreeFilter !== "ALL" && (
                <Button 
                  variant="outline" 
                  className="mt-4"
                  onClick={() => setDegreeFilter("ALL")}
                >
                  View all faculties
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredFaculties.map((faculty) => (
                <div
                  key={faculty.id}
                  className="group relative flex flex-col justify-between rounded-xl border border-border/60 bg-card/70 p-3 sm:p-4 shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-1 hover:border-primary/50"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                      <GraduationCap className="h-4 w-4 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors text-sm truncate">
                          {faculty.displayName}
                        </h3>
                        <Badge
                          variant={getDegreeBadgeVariant(faculty.degreeType)}
                          className="flex-shrink-0 text-[10px] px-2 py-0.5"
                        >
                          {getDegreeDisplayName(faculty.degreeType)}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2">
                        {faculty.name}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditFaculty(faculty)}
                      className="h-7 w-7 p-0 opacity-70 hover:opacity-100 hover:bg-primary/10 transition-all"
                      title="Edit faculty"
                    >
                      <Edit className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openDeleteFaculty(faculty)}
                      className="h-7 w-7 p-0 text-destructive/80 hover:text-destructive hover:bg-destructive/10 transition-all"
                      title="Delete faculty"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Faculty Modal */}
      <Dialog open={createFacultyOpen} onOpenChange={setCreateFacultyOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Create New Faculty
            </DialogTitle>
            <DialogDescription>
              Add a new faculty to the university. All fields are required.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="createName" className="text-sm font-medium">
                Faculty Name
              </Label>
              <Input
                id="createName"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Faculty of Computing and Information Technology"
                className="w-full"
              />
              <p className="text-xs text-muted-foreground">
                The full official name of the faculty
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="createDisplayName" className="text-sm font-medium">
                Display Name
              </Label>
              <Input
                id="createDisplayName"
                value={formData.displayName}
                onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                placeholder="e.g., Faculty of Computing and IT"
                className="w-full"
              />
              <p className="text-xs text-muted-foreground">
                A shorter name used for display purposes
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="createDegreeType" className="text-sm font-medium">
                Degree Type
              </Label>
              <Select
                value={formData.degreeType}
                onValueChange={(value) => setFormData({ ...formData, degreeType: value as DegreeType })}
              >
                <SelectTrigger id="createDegreeType" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="BACHELOR">Bachelor Degree</SelectItem>
                  <SelectItem value="MASTER">Master Degree</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                The type of degrees offered by this faculty
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setCreateFacultyOpen(false)}
              disabled={createLoading}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleCreateFaculty} 
              disabled={createLoading}
              className="min-w-20"
            >
              {createLoading ? (
                <>
                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-background border-t-transparent mr-2" />
                  Creating...
                </>
              ) : (
                "Create Faculty"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Faculty Modal */}
      <Dialog open={editFacultyOpen} onOpenChange={setEditFacultyOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5" />
              Edit Faculty
            </DialogTitle>
            <DialogDescription>
              Update faculty information. All fields are required.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="editName" className="text-sm font-medium">
                Faculty Name
              </Label>
              <Input
                id="editName"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Faculty of Computing and Information Technology"
                className="w-full"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="editDisplayName" className="text-sm font-medium">
                Display Name
              </Label>
              <Input
                id="editDisplayName"
                value={formData.displayName}
                onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                placeholder="e.g., Faculty of Computing and IT"
                className="w-full"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="editDegreeType" className="text-sm font-medium">
                Degree Type
              </Label>
              <Select
                value={formData.degreeType}
                onValueChange={(value) => setFormData({ ...formData, degreeType: value as DegreeType })}
              >
                <SelectTrigger id="editDegreeType" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="BACHELOR">Bachelor Degree</SelectItem>
                  <SelectItem value="MASTER">Master Degree</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setEditFacultyOpen(false)}
              disabled={editLoading}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleUpdateFaculty} 
              disabled={editLoading}
              className="min-w-20"
            >
              {editLoading ? (
                <>
                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-background border-t-transparent mr-2" />
                  Updating...
                </>
              ) : (
                "Update Faculty"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Faculty Modal */}
      <Dialog open={deleteFacultyOpen} onOpenChange={setDeleteFacultyOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" />
              Delete Faculty
            </DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete the faculty
              {" "}<strong>&ldquo;{selectedFaculty?.displayName}&rdquo;</strong> and remove all associated data.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-destructive/10 border border-destructive/20">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-destructive/20 flex items-center justify-center">
                <Trash2 className="h-4 w-4 text-destructive" />
              </div>
              <div className="text-sm">
                <p className="font-medium text-destructive">Warning: Destructive Action</p>
                <p className="text-destructive/80">This will affect all related courses and programs.</p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setDeleteFacultyOpen(false)}
              disabled={deleteLoading}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleDeleteFaculty} 
              disabled={deleteLoading}
              className="min-w-20"
            >
              {deleteLoading ? (
                <>
                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-background border-t-transparent mr-2" />
                  Deleting...
                </>
              ) : (
                "Delete Faculty"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function ManageFacultiesPage() {
  return (
    <ProtectedRoute allowedRoles={["ADMIN", "SUPERADMIN"]}>
      <ManageFacultiesPageContent />
    </ProtectedRoute>
  )
}
