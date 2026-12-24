"use client"

import { useState, useEffect } from "react"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Search, Filter, X } from "lucide-react"
import { apiClient } from "@/lib/api/client"
import { useAppDispatch } from "@/redux/hooks"
import { addStudent } from "@/redux/slices/studentsSlice"
import type { Student as ReduxStudent } from "@/redux/slices/studentsSlice"
import type { Shift, DegreeType } from "@prisma/client"

interface CreateStudentFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}


export function CreateStudentForm({ open, onOpenChange }: CreateStudentFormProps) {
  const dispatch = useAppDispatch()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    faculty: "",
    departmentId: "",
    year: new Date().getFullYear().toString().slice(-2),
    shift: "" as Shift,
    currentSemester: "1",
    isScholarship: false,
    degreeType: "BACHELOR" as DegreeType,
  });

  const [faculties, setFaculties] = useState<Array<{ id: string; name: string; displayName: string }>>([]);
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const [loadingDepts, setLoadingDepts] = useState(false)

  useEffect(() => {
    async function getFaculties() {
      try {
        const res = await apiClient.get(`/api/admin/faculties?degree=${encodeURIComponent(formData.degreeType)}`);
        if (res.success) {
          const list = Array.isArray(res.data) ? (res.data as Array<{ id: string; name: string; displayName: string }>) : []
          setFaculties(list.map((faculty) => ({
            id: faculty.id,
            name: faculty.name,
            displayName: faculty.displayName
          })));
        }
      } catch (error) {
        console.error("Failed to fetch faculties", error);
      }
    }

    getFaculties();
  }, [formData.degreeType]);

  // Reset semester when degree type changes
  useEffect(() => {
    if (formData.degreeType === "MASTER" && parseInt(formData.currentSemester) > 5) {
      setFormData(prev => ({ ...prev, currentSemester: "1" }));
    }
  }, [formData.degreeType, formData.currentSemester]);

  // When degree type changes, reset faculty and departments to enforce correct selection
  useEffect(() => {
    setFormData(prev => ({ ...prev, faculty: "", departmentId: "" }))
    setDepartments([])
  }, [formData.degreeType])

  // Fetch departments when faculty changes (same behavior for bachelor and master)
  useEffect(() => {
    async function fetchDepartments() {
      if (!formData.faculty) {
        setDepartments([]);
        return;
      }

      try {
        setLoadingDepts(true)
        const res = await apiClient.get(`/api/admin/departments?facultyId=${encodeURIComponent(formData.faculty)}&degree=${encodeURIComponent(formData.degreeType)}`)
        if (res.success && Array.isArray(res.data)) {
          setDepartments(res.data.map((d: { id: string; name: string }) => ({ id: d.id, name: d.name })));
        } else {
          setDepartments([]);
        }
      } catch (error) {
        console.error("Failed to fetch departments", error);
        setDepartments([]);
      } finally {
        setLoadingDepts(false)
      }
    }

    fetchDepartments();
  }, [formData.faculty, formData.degreeType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    setLoading(true)

    try {
      const response = await apiClient.post("/api/admin/students", {
          name: formData.name,
          phone: formData.phone,
          facultyId: formData.faculty,
          departmentId: formData.departmentId || undefined,
          year: parseInt(formData.year),
          shift: formData.shift,
          currentSemester: parseInt(formData.currentSemester),
          isScholarship: formData.isScholarship,
          degreeType: formData.degreeType,
        })

      if (response.success && response.data) {
        const studentData = response.data as ReduxStudent
        dispatch(addStudent(studentData))
        onOpenChange(false)
        toast.success("Student created successfully")
        setFormData({
          name: "",
          phone: "",
          faculty: "",
          departmentId: "",
          year: new Date().getFullYear().toString().slice(-2),
          shift: "M" as Shift,
          currentSemester: "1",
          isScholarship: false,
          degreeType: "BACHELOR" as DegreeType,
        })
      } else {
        const msg = typeof response.error === "string" ? response.error : response.error?.message || "Failed to create student"
        toast.error(msg)
      }
    } catch {
      console.error("Error creating student:")
      toast.error("Failed to create student")
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (key: string, value: string | number | boolean | DegreeType | Shift) => {
    setFormData(prev => {
      const next = { ...prev, [key]: value }
      if (key === "faculty") {
        next.departmentId = ""
      }
      return next
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        {/* <Button>
          <UserPlus className="mr-2 h-4 w-4" />
          Add Student
        </Button> */}
      </DialogTrigger>
      <DialogContent className="w-[96vw] sm:max-w-3xl md:max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create New Student</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="name">Full Name *</Label>
              <Input id="name" value={formData.name} onChange={(e) => handleChange("name", e.target.value)} placeholder="Student full name" required />
            </div>

            {/* Phone */}
            <div className="space-y-2">
              <Label htmlFor="phone">Phone *</Label>
              <Input id="phone" value={formData.phone} onChange={(e) => handleChange("phone", e.target.value)} placeholder="+255 XXX XXX XXX" required />
            </div>

            {/* Degree Type */}
            <div className="space-y-2">
              <Label htmlFor="degreeType">Degree Type *</Label>
              <Select onValueChange={(value: DegreeType) => handleChange("degreeType", value)} value={formData.degreeType}>
                <SelectTrigger className="min-w-[200px]">
                  <SelectValue placeholder="Select degree type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="BACHELOR">Bachelor</SelectItem>
                  <SelectItem value="MASTER">Master</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Faculty */}
            <div className="space-y-2">
              <Label htmlFor="faculty">Faculty *</Label>
              <Select
                onValueChange={(value) =>
                  handleChange("faculty", value)
                }
                value={formData.faculty}
              >
                <SelectTrigger className="min-w-[200px]">
                  <SelectValue placeholder="Select faculty" />
                </SelectTrigger>
                <SelectContent className="max-w-[400px]">
                  {faculties.map((faculty) => (
                    <SelectItem 
                      key={faculty.id} 
                      value={faculty.id}
                      className="break-words whitespace-normal"
                    >
                      <span className="truncate block max-w-full">
                        {faculty.displayName}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Department (optional) */}
            <div className="space-y-2">
              <Label htmlFor="department">Department (optional)</Label>
              <Select
                onValueChange={(value) => handleChange("departmentId", value)}
                value={formData.departmentId}
                disabled={!formData.faculty}
              >
                <SelectTrigger className="min-w-[200px]">
                  <SelectValue 
                    placeholder={
                      !formData.faculty 
                        ? "Select faculty first" 
                        : loadingDepts 
                          ? "Loading departments..." 
                          : "Select department (optional)"
                    } 
                  />
                </SelectTrigger>
                <SelectContent className="max-w-[400px]">
                  {departments.length === 0 && !loadingDepts ? (
                    <SelectItem value="__no_dept__" disabled>
                      {formData.faculty ? "No departments available for this faculty" : "Select a faculty first"}
                    </SelectItem>
                  ) : (
                    departments.map((d) => (
                      <SelectItem 
                        key={d.id} 
                        value={d.id}
                        className="break-words whitespace-normal"
                      >
                        <span className="truncate block max-w-full">
                          {d.name}
                        </span>
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* Year */}
            <div className="space-y-2">
              <Label htmlFor="year">Year *</Label>
              <Select onValueChange={(value) => handleChange("year", value)} value={formData.year}>
                <SelectTrigger className="min-w-[120px]">
                  <SelectValue placeholder="Select year" />
                </SelectTrigger>
                <SelectContent>
                 <SelectItem value="26">2026</SelectItem>
                  <SelectItem value="25">2025</SelectItem>
                  <SelectItem value="24">2024</SelectItem>
                  <SelectItem value="23">2023</SelectItem>
                  <SelectItem value="22">2022</SelectItem>
                  <SelectItem value="21">2021</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Shift */}
            <div className="space-y-2">
              <Label htmlFor="shift">Shift *</Label>
              <Select onValueChange={(value: Shift) => handleChange("shift", value)} value={formData.shift}>
                <SelectTrigger className="min-w-[120px]">
                  <SelectValue placeholder="Select shift" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="M">Morning (M)</SelectItem>
                  <SelectItem value="A">Afternoon (A)</SelectItem>
                  <SelectItem value="E">Evening (E)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Current Semester */}
            <div className="space-y-2">
              <Label htmlFor="currentSemester">Current Semester *</Label>
              <Select onValueChange={(value) => handleChange("currentSemester", value)} value={formData.currentSemester}>
                <SelectTrigger className="min-w-[120px]">
                  <SelectValue placeholder="Select semester" />
                </SelectTrigger>
                <SelectContent>
                  {formData.degreeType === "BACHELOR" 
                    ? [1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => (
                        <SelectItem key={s} value={String(s)}>Semester {s}</SelectItem>
                      ))
                    : [1, 2, 3, 4, 5].map((s) => (
                        <SelectItem key={s} value={String(s)}>Semester {s}</SelectItem>
                      ))
                  }
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Scholarship */}
          <div className="flex items-center space-x-2">
            <input
              id="isScholarship"
              type="checkbox"
              checked={formData.isScholarship}
              onChange={(e) => setFormData(prev => ({ ...prev, isScholarship: e.target.checked }))}
              className="h-4 w-4 rounded border-border"
            />
            <Label htmlFor="isScholarship">Scholarship student (no tuition payment)</Label>
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? "Creating..." : "Create Student"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// Student Dashboard Component
export function StudentManagementDashboard() {
  const stats = {
    total: 2,
    scholarship: 1,
    active: 2,
    faculties: 2
  };

  const [faculties, setFaculties] = useState<Array<{ id: string; name: string; displayName: string }>>([]);
  const [filters, setFilters] = useState({
    search: "",
    faculty: "all",
    shift: "all",
    semester: "all"
  });

  useEffect(() => {
    async function getFaculties() {
      try {
        const res = await apiClient.get(`/api/admin/faculties`);
        if (res.success) {
          const list = Array.isArray(res.data) ? (res.data as Array<{ id: string; name: string; displayName: string }>) : []
          setFaculties(list.map((faculty) => ({
            id: faculty.id,
            name: faculty.name,
            displayName: faculty.displayName
          })));
        }
      } catch (error) {
        console.error("Failed to fetch faculties", error);
      }
    }

    getFaculties();
  }, []);

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const clearAllFilters = () => {
    setFilters({
      search: "",
      faculty: "all",
      shift: "all",
      semester: "all"
    });
  };

  return (
    <div className="min-h-screen bg-gray-50/30">
      {/* Stats Section - Fixed Position */}
      <div className="sticky top-0 z-10 bg-white border-b border-gray-200 p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
          <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">Total Students</h3>
            <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">Scholarship</h3>
            <p className="text-2xl font-bold text-gray-900">{stats.scholarship}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">Active</h3>
            <p className="text-2xl font-bold text-gray-900">{stats.active}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">Faculties</h3>
            <p className="text-2xl font-bold text-gray-900">{stats.faculties}</p>
          </div>
        </div>

        {/* Filters Section - Fixed Position */}
        <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-gray-500" />
              <h3 className="text-sm font-medium text-gray-900">Filters</h3>
              <span className="text-xs text-gray-500">Filter students by different criteria</span>
            </div>
            <CreateStudentForm open={false} onOpenChange={() => {}} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Search */}
            <div className="lg:col-span-2">
              <Label htmlFor="search" className="text-xs font-medium text-gray-700">
                Search students by name, code, or phone...
              </Label>
              <div className="relative mt-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  id="search"
                  placeholder="Search students..."
                  value={filters.search}
                  onChange={(e) => handleFilterChange("search", e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            {/* Faculty Filter */}
            <div>
              <Label htmlFor="faculty" className="text-xs font-medium text-gray-700">Faculty</Label>
              <Select value={filters.faculty} onValueChange={(value) => handleFilterChange("faculty", value)}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="All Faculties" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Faculties</SelectItem>
                  {faculties.map((faculty) => (
                    <SelectItem key={faculty.id} value={faculty.id}>
                      {faculty.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Shift Filter */}
            <div>
              <Label htmlFor="shift" className="text-xs font-medium text-gray-700">Shift</Label>
              <Select value={filters.shift} onValueChange={(value) => handleFilterChange("shift", value)}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="All Shifts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Shifts</SelectItem>
                  <SelectItem value="M">Morning</SelectItem>
                  <SelectItem value="A">Afternoon</SelectItem>
                  <SelectItem value="E">Evening</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Semester Filter */}
            <div>
              <Label htmlFor="semester" className="text-xs font-medium text-gray-700">Semester</Label>
              <Select value={filters.semester} onValueChange={(value) => handleFilterChange("semester", value)}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="All Semesters" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Semesters</SelectItem>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((semester) => (
                    <SelectItem key={semester} value={String(semester)}>
                      Semester {semester}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Clear Filters */}
          {(filters.search || filters.faculty !== "all" || filters.shift !== "all" || filters.semester !== "all") && (
            <div className="flex justify-end mt-4">
              <Button variant="outline" size="sm" onClick={clearAllFilters} className="flex items-center gap-2">
                <X className="h-4 w-4" />
                Clear All Filters
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Student List Section - Scrollable */}
      <div className="p-6">
        {/* Student list content goes here */}
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <p className="text-gray-500 text-center">Student list will appear here</p>
          {/* You can map through your students data here */}
        </div>
      </div>
    </div>
  );
}
