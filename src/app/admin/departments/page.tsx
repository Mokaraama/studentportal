"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter, usePathname } from "next/navigation"

import { ProtectedRoute } from "@/components/protected-route"
import { apiClient } from "@/lib/api/client"
import { DegreeType } from "@prisma/client"
import { toast } from "sonner"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ChevronDown, ChevronRight, RefreshCw, Building, Layers, Edit, Trash2, ArrowLeft, Plus, Users, BookOpen } from "lucide-react"

type DegreeFilter = "ALL" | DegreeType

type DepartmentSummary = {
  id: string
  name: string
  degreeType: DegreeType
  facultyId: string
  createdAt: string
  updatedAt: string
  _count?: {
    students: number
    courses: number
    admins: number
  }
}

type FacultyWithDepartments = {
  id: string
  name: string
  displayName: string
  degreeType: DegreeType
  createdAt: string
  updatedAt: string
  departments: DepartmentSummary[]
}

const degreeLabels: Record<DegreeType, string> = {
  BACHELOR: "Bachelor",
  MASTER: "Master",
}

const degreeBadgeVariant: Record<DegreeType, "default" | "secondary"> = {
  BACHELOR: "default",
  MASTER: "secondary",
}

function ManageDepartmentsPageContent() {
  const router = useRouter()
  const pathname = usePathname()
  const isSuperadminRoute = pathname.startsWith("/superadmin")
  const dashboardPath = isSuperadminRoute ? "/superadmin/dashboard" : "/admin/dashboard"
  const [faculties, setFaculties] = useState<FacultyWithDepartments[]>([])
  const [loading, setLoading] = useState(true)
  const [degreeFilter, setDegreeFilter] = useState<DegreeFilter>("ALL")
  const [expandedFaculties, setExpandedFaculties] = useState<Record<string, boolean>>({})
  const [createForm, setCreateForm] = useState<{
    degreeType: "" | DegreeType
    facultyId: string
    name: string
  }>({
    degreeType: "",
    facultyId: "",
    name: "",
  })
  const [formErrors, setFormErrors] = useState<{
    degreeType?: string
    facultyId?: string
    name?: string
  }>({})
  const [createLoading, setCreateLoading] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedDepartment, setSelectedDepartment] = useState<{
    department: DepartmentSummary
    faculty: FacultyWithDepartments
  } | null>(null)
  const [editForm, setEditForm] = useState<{
    degreeType: "" | DegreeType
    facultyId: string
    name: string
  }>({
    degreeType: "",
    facultyId: "",
    name: "",
  })
  const [editErrors, setEditErrors] = useState<{
    degreeType?: string
    facultyId?: string
    name?: string
  }>({})
  const [editLoading, setEditLoading] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const fetchFaculties = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiClient.get<FacultyWithDepartments[]>("/api/department/get-all?includeFaculties=true")
      if (res.success && Array.isArray(res.data)) {
        const list = res.data as FacultyWithDepartments[]
        setFaculties(list)
        setExpandedFaculties((prev) => {
          const next: Record<string, boolean> = {}
          list.forEach((faculty) => {
            next[faculty.id] = prev[faculty.id] ?? false
          })
          return next
        })
      } else {
        toast.error(res.error?.message || "Failed to load departments")
      }
    } catch (error) {
      console.error("Fetch departments error:", error)
      toast.error("Failed to load departments")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchFaculties()
  }, [fetchFaculties])

  const filteredFaculties = useMemo(() => {
    if (degreeFilter === "ALL") return faculties
    return faculties.filter((faculty) => faculty.degreeType === degreeFilter)
  }, [faculties, degreeFilter])

  const availableFacultiesForSelection = useMemo(() => {
    if (!createForm.degreeType) return []
    return faculties.filter((faculty) => faculty.degreeType === createForm.degreeType)
  }, [faculties, createForm.degreeType])

  const availableFacultiesForEdit = useMemo(() => {
    if (!editForm.degreeType) return []
    return faculties.filter((faculty) => faculty.degreeType === editForm.degreeType)
  }, [faculties, editForm.degreeType])

  const summary = useMemo(() => {
    const bachelorCount = faculties.filter((f) => f.degreeType === "BACHELOR").length
    const masterCount = faculties.filter((f) => f.degreeType === "MASTER").length
    const departmentCount = faculties.reduce((total, faculty) => total + faculty.departments.length, 0)
    const totalStudents = faculties.reduce((total, faculty) => 
      total + faculty.departments.reduce((deptTotal, dept) => 
        deptTotal + (dept._count?.students || 0), 0), 0)
    const totalCourses = faculties.reduce((total, faculty) => 
      total + faculty.departments.reduce((deptTotal, dept) => 
        deptTotal + (dept._count?.courses || 0), 0), 0)
    
    return {
      faculties: faculties.length,
      bachelorCount,
      masterCount,
      departmentCount,
      totalStudents,
      totalCourses,
    }
  }, [faculties])

  const toggleFaculty = (facultyId: string) => {
    setExpandedFaculties((prev) => ({ ...prev, [facultyId]: !prev[facultyId] }))
  }

  const handleDegreeChange = (value: DegreeType | "") => {
    setCreateForm((prev) => ({
      degreeType: value,
      facultyId: "",
      name: prev.name,
    }))
    setFormErrors((prev) => ({ ...prev, degreeType: undefined, facultyId: undefined }))
  }

  const validateForm = () => {
    const errors: typeof formErrors = {}
    if (!createForm.degreeType) {
      errors.degreeType = "Select a degree type"
    }
    if (!createForm.facultyId) {
      errors.facultyId = "Select a faculty"
    }
    if (!createForm.name.trim()) {
      errors.name = "Department name is required"
    }
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const resetForm = () => {
    setCreateForm({ degreeType: "", facultyId: "", name: "" })
    setFormErrors({})
  }

  const handleCreateDepartment = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!validateForm()) return

    setCreateLoading(true)
    try {
      const response = await apiClient.post("/api/department/create", {
        name: createForm.name.trim(),
        facultyId: createForm.facultyId,
        degreeType: createForm.degreeType,
      })

      if (response.success) {
        toast.success("Department created successfully")
        resetForm()
        fetchFaculties()
      } else {
        toast.error(response.error?.message || "Failed to create department")
      }
    } catch (error) {
      console.error("Create department error:", error)
      toast.error("Failed to create department")
    } finally {
      setCreateLoading(false)
    }
  }

  const openEditDepartment = (department: DepartmentSummary, faculty: FacultyWithDepartments) => {
    setSelectedDepartment({ department, faculty })
    setEditForm({
      degreeType: department.degreeType,
      facultyId: faculty.id,
      name: department.name,
    })
    setEditErrors({})
    setEditDialogOpen(true)
  }

  const openDeleteDepartment = (department: DepartmentSummary, faculty: FacultyWithDepartments) => {
    setSelectedDepartment({ department, faculty })
    setDeleteDialogOpen(true)
  }

  const handleEditDegreeChange = (value: DegreeType | "") => {
    setEditForm((prev) => ({
      degreeType: value,
      facultyId: "",
      name: prev.name,
    }))
    setEditErrors((prev) => ({ ...prev, degreeType: undefined, facultyId: undefined }))
  }

  const validateEditForm = () => {
    const errors: typeof editErrors = {}
    if (!editForm.degreeType) {
      errors.degreeType = "Select a degree type"
    }
    if (!editForm.facultyId) {
      errors.facultyId = "Select a faculty"
    }
    if (!editForm.name.trim()) {
      errors.name = "Department name is required"
    }
    setEditErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleUpdateDepartment = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!selectedDepartment) return
    if (!validateEditForm()) return

    setEditLoading(true)
    try {
      const response = await apiClient.put(`/api/department/update/${selectedDepartment.department.id}`, {
        name: editForm.name.trim(),
        facultyId: editForm.facultyId,
        degreeType: editForm.degreeType,
      })

      if (response.success) {
        toast.success("Department updated successfully")
        setEditDialogOpen(false)
        fetchFaculties()
      } else {
        toast.error(response.error?.message || "Failed to update department")
      }
    } catch (error) {
      console.error("Update department error:", error)
      toast.error("Failed to update department")
    } finally {
      setEditLoading(false)
    }
  }

  const handleDeleteDepartment = async () => {
    if (!selectedDepartment) return
    setDeleteLoading(true)
    try {
      const response = await apiClient.delete(`/api/department/delete/${selectedDepartment.department.id}`)
      if (response.success) {
        toast.success("Department deleted successfully")
        setDeleteDialogOpen(false)
        fetchFaculties()
      } else {
        toast.error(response.error?.message || "Failed to delete department")
      }
    } catch (error) {
      console.error("Delete department error:", error)
      toast.error("Failed to delete department")
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-emerald-50/30 py-8">
      <div className="container mx-auto px-4 max-w-7xl">
        {/* Header Section */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-8">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="icon"
              onClick={() => router.push(dashboardPath)}
              className="h-12 w-12 rounded-xl border-2 shadow-sm hover:shadow-md transition-all duration-200 hover:scale-105"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="space-y-2">
              <h1 className="text-4xl font-bold bg-gradient-to-r from-slate-800 via-blue-800 to-emerald-800 bg-clip-text text-transparent">
                Manage Departments
              </h1>
              <p className="text-lg text-slate-600 max-w-2xl">
                Organize and manage academic departments across faculties. Create new departments, edit existing ones, and maintain your institution&apos;s structure.
              </p>
            </div>
          </div>
          
          <Button 
            onClick={fetchFaculties} 
            disabled={loading}
            variant="outline"
            className="h-12 px-6 rounded-xl border-2 shadow-sm hover:shadow-md transition-all duration-200"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh Data
          </Button>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 mb-8">
          <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-xl hover:shadow-2xl transition-all duration-300 hover:-translate-y-1">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardDescription className="text-blue-100 text-sm font-semibold">
                  Total Faculties
                </CardDescription>
                <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center">
                  <Building className="h-5 w-5" />
                </div>
              </div>
              <CardTitle className="text-3xl font-bold mt-2">{summary.faculties}</CardTitle>
            </CardHeader>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
          </Card>

          <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-xl hover:shadow-2xl transition-all duration-300 hover:-translate-y-1">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardDescription className="text-emerald-100 text-sm font-semibold">
                  Total Departments
                </CardDescription>
                <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center">
                  <Layers className="h-5 w-5" />
                </div>
              </div>
              <CardTitle className="text-3xl font-bold mt-2">{summary.departmentCount}</CardTitle>
            </CardHeader>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
          </Card>

          <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-violet-500 to-violet-600 text-white shadow-xl hover:shadow-2xl transition-all duration-300 hover:-translate-y-1">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardDescription className="text-violet-100 text-sm font-semibold">
                  Total Students
                </CardDescription>
                <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center">
                  <Users className="h-5 w-5" />
                </div>
              </div>
              <CardTitle className="text-3xl font-bold mt-2">{summary.totalStudents}</CardTitle>
            </CardHeader>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
          </Card>

          <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-xl hover:shadow-2xl transition-all duration-300 hover:-translate-y-1">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardDescription className="text-amber-100 text-sm font-semibold">
                  Total Courses
                </CardDescription>
                <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center">
                  <BookOpen className="h-5 w-5" />
                </div>
              </div>
              <CardTitle className="text-3xl font-bold mt-2">{summary.totalCourses}</CardTitle>
            </CardHeader>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
          </Card>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
          {/* Left Column - Filters and Creation */}
          <div className="xl:col-span-1 space-y-6">
            {/* Degree Filter */}
            <Card className="border-2 border-slate-200/60 bg-white/80 backdrop-blur-sm shadow-lg rounded-2xl overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-slate-50 to-blue-50/50 pb-4 border-b border-slate-200/40">
                <CardTitle className="flex items-center gap-2 text-slate-800 text-lg">
                  <Layers className="h-5 w-5 text-blue-600" />
                  Filter by Degree
                </CardTitle>
                <CardDescription className="text-slate-600">
                  Focus on specific degree programs
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <Tabs
                  value={degreeFilter}
                  onValueChange={(value) => setDegreeFilter(value as DegreeFilter)}
                  className="w-full"
                >
                  <TabsList className="grid grid-cols-3 w-full bg-slate-100/80 p-1 rounded-xl">
                    <TabsTrigger 
                      value="ALL" 
                      className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-blue-700 transition-all duration-200"
                    >
                      All
                    </TabsTrigger>
                    <TabsTrigger 
                      value="BACHELOR" 
                      className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-blue-700 transition-all duration-200"
                    >
                      Bachelor
                    </TabsTrigger>
                    <TabsTrigger 
                      value="MASTER" 
                      className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-blue-700 transition-all duration-200"
                    >
                      Master
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </CardContent>
            </Card>

            {/* Create Department Form */}
            <Card className="border-2 border-slate-200/60 bg-white/80 backdrop-blur-sm shadow-lg rounded-2xl overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-slate-50 to-emerald-50/50 pb-4 border-b border-slate-200/40">
                <CardTitle className="flex items-center gap-2 text-slate-800 text-lg">
                  <Plus className="h-5 w-5 text-emerald-600" />
                  Create New Department
                </CardTitle>
                <CardDescription className="text-slate-600">
                  Add a new department to your institution
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <form onSubmit={handleCreateDepartment} className="space-y-4">
                  <div className="space-y-3">
                    <Label htmlFor="degreeType" className="text-sm font-semibold text-slate-700">
                      Degree Type *
                    </Label>
                    <Select
                      value={createForm.degreeType || "none"}
                      onValueChange={(value) => handleDegreeChange(value === "none" ? "" : (value as DegreeType))}
                    >
                      <SelectTrigger 
                        id="degreeType" 
                        className="w-full rounded-xl border-2 border-slate-200 bg-white/80 h-12 transition-all duration-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      >
                        <SelectValue placeholder="Select degree type" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-2 border-slate-200 bg-white/95 backdrop-blur-sm">
                        <SelectItem value="none" disabled className="rounded-lg">
                          Select degree type
                        </SelectItem>
                        <SelectItem value="BACHELOR" className="rounded-lg">Bachelor</SelectItem>
                        <SelectItem value="MASTER" className="rounded-lg">Master</SelectItem>
                      </SelectContent>
                    </Select>
                    {formErrors.degreeType && (
                      <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg border border-red-200">
                        {formErrors.degreeType}
                      </p>
                    )}
                  </div>

                  <div className="space-y-3">
                    <Label htmlFor="faculty" className="text-sm font-semibold text-slate-700">
                      Faculty *
                    </Label>
                    <Select
                      value={createForm.facultyId || "none"}
                      onValueChange={(value) =>
                        setCreateForm((prev) => ({ ...prev, facultyId: value === "none" ? "" : value }))
                      }
                      disabled={!createForm.degreeType}
                    >
                      <SelectTrigger 
                        id="faculty" 
                        className="w-full rounded-xl border-2 border-slate-200 bg-white/80 h-12 transition-all duration-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50"
                      >
                        <SelectValue placeholder={createForm.degreeType ? "Select faculty" : "Select degree first"} />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-2 border-slate-200 bg-white/95 backdrop-blur-sm">
                        <SelectItem value="none" disabled className="rounded-lg">
                          Select faculty
                        </SelectItem>
                        {availableFacultiesForSelection.map((faculty) => (
                          <SelectItem key={faculty.id} value={faculty.id} className="rounded-lg">
                            {faculty.displayName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {formErrors.facultyId && (
                      <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg border border-red-200">
                        {formErrors.facultyId}
                      </p>
                    )}
                  </div>

                  <div className="space-y-3">
                    <Label htmlFor="departmentName" className="text-sm font-semibold text-slate-700">
                      Department Name *
                    </Label>
                    <Input
                      id="departmentName"
                      value={createForm.name}
                      onChange={(event) => setCreateForm((prev) => ({ ...prev, name: event.target.value }))}
                      placeholder="e.g., Department of Software Engineering"
                      disabled={!createForm.degreeType || !createForm.facultyId}
                      className="rounded-xl border-2 border-slate-200 bg-white/80 h-12 transition-all duration-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50"
                    />
                    {formErrors.name && (
                      <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg border border-red-200">
                        {formErrors.name}
                      </p>
                    )}
                  </div>

                  <Button 
                    type="submit" 
                    disabled={createLoading}
                    className="w-full h-12 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-semibold shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-0.5"
                  >
                    {createLoading ? (
                      <>
                        <div className="h-4 w-4 mr-2 animate-spin rounded-full border-2 border-background border-t-transparent" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4 mr-2" />
                        Create Department
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Departments List */}
          <div className="xl:col-span-2">
            <Card className="border-2 border-slate-200/60 bg-white/80 backdrop-blur-sm shadow-lg rounded-2xl overflow-hidden h-full">
              <CardHeader className="bg-gradient-to-r from-slate-50 to-blue-50/50 pb-4 border-b border-slate-200/40">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-600">
                      <Building className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-slate-800 text-xl">Faculties & Departments</CardTitle>
                      <CardDescription className="text-slate-600">
                        Manage departments within each faculty
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-white/80 backdrop-blur-sm text-slate-700 px-3 py-1 rounded-full border-2 border-slate-200">
                    {filteredFaculties.length} {filteredFaculties.length === 1 ? "faculty" : "faculties"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-6">
                {loading ? (
                  <div className="flex flex-col items-center justify-center py-16 gap-4 text-slate-500">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
                    <p className="text-lg font-medium">Loading faculties and departments...</p>
                    <p className="text-sm text-slate-400">This may take a moment</p>
                  </div>
                ) : filteredFaculties.length === 0 ? (
                  <div className="text-center py-16 text-slate-500">
                    <Building className="mx-auto mb-4 h-16 w-16 opacity-40" />
                    <p className="font-semibold text-lg mb-2">No faculties match this filter</p>
                    <p className="text-sm text-slate-400 max-w-sm mx-auto">
                      Try switching the degree type filter or create a new department using the form.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredFaculties.map((faculty) => {
                      const isExpanded = expandedFaculties[faculty.id]
                      return (
                        <div
                          key={faculty.id}
                          className="rounded-xl border-2 border-slate-200/60 bg-white/90 backdrop-blur-sm transition-all duration-300 hover:border-blue-300/60 hover:shadow-lg overflow-hidden"
                        >
                          <button
                            type="button"
                            className="w-full flex items-center justify-between p-6 text-left hover:bg-blue-50/30 transition-colors duration-200"
                            onClick={() => toggleFaculty(faculty.id)}
                          >
                            <div className="flex items-center gap-4">
                              <div
                                className={`h-10 w-10 rounded-xl flex items-center justify-center text-white bg-gradient-to-br from-blue-500 to-blue-600 transition-all duration-300 ${
                                  isExpanded ? "rotate-90 bg-gradient-to-br from-blue-600 to-blue-700" : ""
                                }`}
                              >
                                {isExpanded ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                              </div>
                              <div className="space-y-1">
                                <p className="font-bold text-lg text-slate-800 leading-tight">{faculty.displayName}</p>
                                <p className="text-sm text-slate-600 line-clamp-1">{faculty.name}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <Badge
                                variant={degreeBadgeVariant[faculty.degreeType]}
                                className="text-xs px-3 py-1.5 rounded-full font-semibold border-2"
                              >
                                {degreeLabels[faculty.degreeType]}
                              </Badge>
                              <Badge variant="outline" className="text-xs px-3 py-1.5 rounded-full bg-white/80 border-2 border-slate-200">
                                {faculty.departments.length} {faculty.departments.length === 1 ? "department" : "departments"}
                              </Badge>
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="px-6 pb-6 pt-2 space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                              {faculty.departments.length === 0 ? (
                                <div className="rounded-xl border-2 border-dashed border-slate-300/60 px-6 py-8 text-center text-slate-500 bg-slate-50/50">
                                  <Layers className="mx-auto h-8 w-8 mb-3 opacity-40" />
                                  <p className="font-medium">No departments yet</p>
                                  <p className="text-sm mt-1">Create the first department for this faculty</p>
                                </div>
                              ) : (
                                faculty.departments.map((department) => (
                                  <div
                                    key={department.id}
                                    className="rounded-xl border-2 border-slate-200/60 bg-gradient-to-r from-white to-blue-50/30 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm transition-all duration-300 hover:shadow-md hover:border-blue-300/60 hover:-translate-y-0.5"
                                  >
                                    <div className="flex items-start gap-4 flex-1">
                                      <div className="mt-1.5 h-3 w-3 rounded-full bg-blue-500 shadow-[0_0_0_4px_rgba(59,130,246,0.15)]" />
                                      <div className="space-y-2 flex-1">
                                        <div>
                                          <p className="font-semibold text-slate-800 leading-tight">{department.name}</p>
                                          <div className="flex flex-wrap gap-2 mt-2">
                                            <Badge variant="outline" className="px-2.5 py-0.5 h-6 text-xs rounded-full bg-blue-50/50 border-blue-200 text-blue-700">
                                              {department._count?.students || 0} students
                                            </Badge>
                                            <Badge variant="outline" className="px-2.5 py-0.5 h-6 text-xs rounded-full bg-emerald-50/50 border-emerald-200 text-emerald-700">
                                              {department._count?.courses || 0} courses
                                            </Badge>
                                            <Badge variant="outline" className="px-2.5 py-0.5 h-6 text-xs rounded-full bg-amber-50/50 border-amber-200 text-amber-700">
                                              {department._count?.admins || 0} admins
                                            </Badge>
                                          </div>
                                        </div>
                                        <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                                          <span>Created {new Date(department.createdAt).toLocaleDateString()}</span>
                                          <span>•</span>
                                          <span>Updated {new Date(department.updatedAt).toLocaleDateString()}</span>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex gap-2 justify-end sm:justify-start">
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => openEditDepartment(department, faculty)}
                                        className="h-9 px-4 text-sm gap-2 rounded-lg border-2 border-blue-200 bg-blue-50/50 text-blue-700 hover:bg-blue-100 hover:border-blue-300 transition-all duration-200"
                                      >
                                        <Edit className="h-3.5 w-3.5" />
                                        Edit
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => openDeleteDepartment(department, faculty)}
                                        className="h-9 px-4 text-sm gap-2 rounded-lg border-2 border-red-200 bg-red-50/50 text-red-700 hover:bg-red-100 hover:border-red-300 transition-all duration-200"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        Delete
                                      </Button>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Edit Department Dialog */}
      <Dialog
        open={editDialogOpen}
        onOpenChange={(open) => {
          setEditDialogOpen(open)
          if (!open) {
            setSelectedDepartment(null)
            setEditErrors({})
          }
        }}
      >
        <DialogContent className="sm:max-w-lg rounded-2xl border-2 border-slate-200 bg-white/95 backdrop-blur-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-800 text-xl">
              <Edit className="h-5 w-5 text-blue-600" />
              Edit Department
            </DialogTitle>
            <DialogDescription className="text-slate-600">
              Update the department&apos;s details. Changes will be reflected across the system.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateDepartment} className="space-y-4">
            <div className="space-y-3">
              <Label htmlFor="edit-degree" className="text-sm font-semibold text-slate-700">
                Degree Type *
              </Label>
              <Select
                value={editForm.degreeType || "none"}
                onValueChange={(value) => handleEditDegreeChange(value === "none" ? "" : (value as DegreeType))}
              >
                <SelectTrigger id="edit-degree" className="rounded-xl border-2 border-slate-200 bg-white h-12">
                  <SelectValue placeholder="Select degree type" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-2 border-slate-200 bg-white">
                  <SelectItem value="none" disabled>Select degree</SelectItem>
                  <SelectItem value="BACHELOR">Bachelor</SelectItem>
                  <SelectItem value="MASTER">Master</SelectItem>
                </SelectContent>
              </Select>
              {editErrors.degreeType && (
                <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg border border-red-200">
                  {editErrors.degreeType}
                </p>
              )}
            </div>

            <div className="space-y-3">
              <Label htmlFor="edit-faculty" className="text-sm font-semibold text-slate-700">
                Faculty *
              </Label>
              <Select
                value={editForm.facultyId || "none"}
                onValueChange={(value) => setEditForm((prev) => ({ ...prev, facultyId: value === "none" ? "" : value }))}
                disabled={!editForm.degreeType}
              >
                <SelectTrigger id="edit-faculty" className="rounded-xl border-2 border-slate-200 bg-white h-12 disabled:opacity-50">
                  <SelectValue placeholder={editForm.degreeType ? "Select faculty" : "Select degree first"} />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-2 border-slate-200 bg-white">
                  <SelectItem value="none" disabled>Select faculty</SelectItem>
                  {availableFacultiesForEdit.map((faculty) => (
                    <SelectItem key={faculty.id} value={faculty.id}>
                      {faculty.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {editErrors.facultyId && (
                <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg border border-red-200">
                  {editErrors.facultyId}
                </p>
              )}
            </div>

            <div className="space-y-3">
              <Label htmlFor="edit-name" className="text-sm font-semibold text-slate-700">
                Department Name *
              </Label>
              <Input
                id="edit-name"
                value={editForm.name}
                onChange={(event) => setEditForm((prev) => ({ ...prev, name: event.target.value }))}
                placeholder="Enter department name"
                className="rounded-xl border-2 border-slate-200 bg-white h-12"
              />
              {editErrors.name && (
                <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg border border-red-200">
                  {editErrors.name}
                </p>
              )}
            </div>

            <DialogFooter className="flex flex-col sm:flex-row sm:justify-end gap-3 pt-4">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setEditDialogOpen(false)} 
                disabled={editLoading}
                className="h-11 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 transition-all duration-200"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={editLoading}
                className="h-11 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-semibold shadow-lg hover:shadow-xl transition-all duration-200 hover:-translate-y-0.5"
              >
                {editLoading && (
                  <div className="h-4 w-4 mr-2 animate-spin rounded-full border-2 border-background border-t-transparent" />
                )}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Department Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          setDeleteDialogOpen(open)
          if (!open) {
            setSelectedDepartment(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-md rounded-2xl border-2 border-red-200 bg-white/95 backdrop-blur-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-700 text-xl">
              <Trash2 className="h-5 w-5" />
              Delete Department
            </DialogTitle>
            <DialogDescription className="text-slate-600">
              This action cannot be undone. This will permanently delete the department{" "}
              <strong className="text-red-700">{selectedDepartment?.department.name}</strong> from{" "}
              <strong className="text-slate-700">{selectedDepartment?.faculty.displayName}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-sm text-slate-600 bg-red-50/50 rounded-xl p-4 border border-red-200">
            <p className="font-medium text-red-700">⚠️ Important Notice</p>
            <p>If this department has linked students, courses, or administrators, the deletion will be blocked to maintain data integrity.</p>
          </div>
          <DialogFooter className="flex flex-col sm:flex-row sm:justify-end gap-3 pt-4">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setDeleteDialogOpen(false)} 
              disabled={deleteLoading}
              className="h-11 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 transition-all duration-200"
            >
              Cancel
            </Button>
            <Button 
              type="button" 
              variant="destructive" 
              onClick={handleDeleteDepartment} 
              disabled={deleteLoading}
              className="h-11 rounded-xl bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white font-semibold shadow-lg hover:shadow-xl transition-all duration-200 hover:-translate-y-0.5"
            >
              {deleteLoading && (
                <div className="h-4 w-4 mr-2 animate-spin rounded-full border-2 border-background border-t-transparent" />
              )}
              Delete Department
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function ManageDepartmentsPage() {
  return (
    <ProtectedRoute allowedRoles={["ADMIN", "SUPERADMIN"]}>
      <ManageDepartmentsPageContent />
    </ProtectedRoute>
  )
}