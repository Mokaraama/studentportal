"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Search, Filter, Plus, Users, BookOpen, Clock, Building, Phone, Edit, Trash2, GraduationCap, ChevronLeft, ChevronRight } from 'lucide-react'
import { toast } from "sonner"
import { apiClient } from "@/lib/api/client"
import { useAppDispatch, useAppSelector } from "@/redux/hooks"
import {
  setFilters,
  setLoading,
  setStudents,
  clearFilters,
  updateStudent,
  removeStudent,
} from "@/redux/slices/studentsSlice"
import type { Student } from "@/redux/slices/studentsSlice"
import { ProtectedRoute } from "@/components/protected-route"
import { AdminLayout } from "@/components/admin-layout"
import { CreateStudentForm } from "@/components/create-student-form"
import { EditStudentForm } from "@/components/edit-student-form"

const ITEMS_PER_PAGE = 10

export default function AdminStudentsPage() {
  const dispatch = useAppDispatch()
  const { students, loading, filters } = useAppSelector((state) => state.students)
  const [searchQuery, setSearchQuery] = useState("")
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editingStudent, setEditingStudent] = useState<Student | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [faculties, setFaculties] = useState<Array<{ id: string; name: string; displayName: string }>>([])
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null)

  const parseSemesterFilter = (semesterFilter: string | undefined): number | null => {
    if (!semesterFilter || semesterFilter === "all") return null
    const parsed = Number.parseInt(semesterFilter)
    return isNaN(parsed) ? null : parsed
  }

  async function handleToggleScholarship(student: Student) {
    try {
      const res = await apiClient.put(`/api/admin/students/${encodeURIComponent(student.studentCode)}`, {
        isScholarship: !student.isScholarship,
      })
      if (res.success && res.data) {
        dispatch(updateStudent(res.data as Student))
        toast.success(`Scholarship ${!student.isScholarship ? "enabled" : "disabled"} for ${student.name}`)
      }
    } catch (e) {
      console.error("Toggle scholarship failed", e)
      toast.error("Failed to toggle scholarship")
    }
  }

  function handleEdit(student: Student) {
    setEditingStudent(student)
    setEditModalOpen(true)
  }

  function handleDelete(student: Student) {
    setStudentToDelete(student)
    setDeleteDialogOpen(true)
  }

  async function confirmDelete() {
    if (!studentToDelete) return
    try {
      const res = await apiClient.delete(`/api/admin/students/${encodeURIComponent(studentToDelete.studentCode)}`)
      if (res.success === true) {
        dispatch(removeStudent(studentToDelete.studentCode))
        toast.success(`${studentToDelete.name} has been removed from the system.`)
      } else {
        const msg = typeof res.error === "string" ? res.error : res.error?.message || "Failed to delete student"
        toast.error(msg)
      }
    } catch (e) {
      console.error("Delete student failed", e)
      toast.error("Failed to delete student")
    } finally {
      setDeleteDialogOpen(false)
      setStudentToDelete(null)
    }
  }

  useEffect(() => {
    const fetchStudents = async () => {
      dispatch(setLoading(true))
      try {
        const response = await apiClient.get<Student[]>("/api/admin/students")
        if (response.success && response.data) {
          dispatch(setStudents(response.data))
        } else {
          toast.error(response.error?.message || "Failed to fetch students.")
        }
      } catch (error) {
        console.error("Failed to fetch students:", error)
        dispatch(setStudents([]))
        toast.error("Failed to load students")
      } finally {
        dispatch(setLoading(false))
      }
    }

    const fetchFaculties = async () => {
      try {
        const response = await apiClient.get("/api/admin/faculties")
        if (response.success && response.data) {
          interface FacultyData {
            id: string;
            name: string;
            displayName: string;
          }
          setFaculties((response.data as FacultyData[]).map((faculty: FacultyData) => ({
            id: faculty.id,
            name: faculty.name,
            displayName: faculty.displayName
          })))
        }
      } catch (error) {
        console.error("Failed to fetch faculties:", error)
      }
    }

    fetchStudents()
    fetchFaculties()
  }, [dispatch])

  function handleFilterChange(key: string, value: string) {
    if (value === "all") {
      const newFilters = { ...filters }
      delete newFilters[key as keyof typeof filters]
      dispatch(setFilters(newFilters))
    } else {
      dispatch(setFilters({ [key]: value }))
    }
    setCurrentPage(1)
  }

  const filteredStudents = students.filter((student) => {
    const matchesSearch =
      searchQuery === "" ||
      student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.studentCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.phone?.toLowerCase().includes(searchQuery.toLowerCase())

    const matchesFaculty = !filters.faculty || student.faculty === filters.faculty
    const matchesDegree = !filters.degreeType || student.degreeType === filters.degreeType
    const matchesShift = !filters.shift || student.shift === filters.shift

    const targetSemester = parseSemesterFilter(filters.semester?.toString())
    const matchesSemester = targetSemester === null || student.currentSemester === targetSemester

    return matchesSearch && matchesFaculty && matchesDegree && matchesShift && matchesSemester
  })
 
  const totalPages = Math.ceil(filteredStudents.length / ITEMS_PER_PAGE)
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
  const endIndex = startIndex + ITEMS_PER_PAGE
  const paginatedStudents = filteredStudents.slice(startIndex, endIndex)

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={["ADMIN", "SUPERADMIN"]}>
        <AdminLayout>
          <div className="min-h-screen bg-background flex items-center justify-center p-4">
            <div className="text-center space-y-4">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
              <p className="text-muted-foreground">Loading students...</p>
            </div>
          </div>
        </AdminLayout>
      </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute allowedRoles={["ADMIN", "SUPERADMIN"]}>
      <AdminLayout>
        <div className="min-h-screen bg-background overflow-x-hidden">
          <div className="fixed top-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-lg border-b supports-backdrop-blur:bg-background/60">
            <div className="w-full px-3 sm:px-6 py-3 sm:py-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="p-2 sm:p-3 bg-gradient-to-r from-primary to-primary/80 rounded-lg sm:rounded-xl shadow-lg">
                    <Users className="h-5 w-5 sm:h-6 sm:w-6 text-primary-foreground" />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-xl sm:text-2xl font-bold text-foreground truncate">Students</h1>
                    <p className="text-xs sm:text-sm text-muted-foreground truncate">Manage student records</p>
                  </div>
                </div>
                <Button
                  onClick={() => setCreateModalOpen(true)}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover:shadow-xl transition-all whitespace-nowrap w-full sm:w-auto text-sm sm:text-base"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Student
                </Button>
              </div>
            </div>
          </div>

          <div className="pt-28 sm:pt-32">
            <div className="w-full px-3 sm:px-4 md:px-6 py-4 sm:py-6 mx-auto max-w-full xl:max-w-screen-2xl">
              <div className="space-y-4 sm:space-y-6 w-full max-w-full">
                {/* Stats Cards - 5 compact cards in a single row */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 sm:gap-4 max-w-full items-stretch">
                  {/* Overview card */}
                  <Card className="border bg-card/50 backdrop-blur-sm">
                    <CardContent className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <Users className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <h1 className="text-base sm:text-xl font-bold tracking-tight truncate">Students</h1>
                          <p className="text-xs sm:text-sm text-muted-foreground truncate">Manage and view all student records</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Total students */}
                  <Card className="border bg-card/50 backdrop-blur-sm">
                    <CardContent className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <Users className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-muted-foreground truncate">Total Students</p>
                          <p className="text-lg sm:text-2xl font-bold text-foreground">{students.length}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Scholarship */}
                  <Card className="border bg-card/50 backdrop-blur-sm">
                    <CardContent className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-green-500/10 flex items-center justify-center flex-shrink-0">
                          <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5 text-green-600 dark:text-green-400" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-muted-foreground truncate">Scholarship</p>
                          <p className="text-lg sm:text-2xl font-bold text-foreground">
                            {students.filter((s) => s.isScholarship).length}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Active */}
                  <Card className="border bg-card/50 backdrop-blur-sm">
                    <CardContent className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                          <Clock className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-muted-foreground truncate">Active</p>
                          <p className="text-lg sm:text-2xl font-bold text-foreground">
                            {students.filter((s) => s.isActive).length}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Faculties */}
                  <Card className="border bg-card/50 backdrop-blur-sm">
                    <CardContent className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-purple-500/10 flex items-center justify-center flex-shrink-0">
                          <Building className="h-4 w-4 sm:h-5 sm:w-5 text-purple-600 dark:text-purple-400" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-muted-foreground truncate">Faculties</p>
                          <p className="text-lg sm:text-2xl font-bold text-foreground">
                            {new Set(students.map((s) => s.faculty)).size}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Filters Card */}
                <Card className="border bg-card/50 backdrop-blur-sm w-full">
                  <CardHeader className="pb-3 sm:pb-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
                      <div className="flex items-center gap-2 sm:gap-3">
                        <div className="p-2 bg-orange-500/10 rounded-lg flex-shrink-0">
                          <Filter className="h-4 w-4 sm:h-5 sm:w-5 text-orange-600 dark:text-orange-400" />
                        </div>
                        <div className="min-w-0">
                          <CardTitle className="text-base sm:text-lg text-foreground truncate">Filters</CardTitle>
                          <CardDescription className="text-xs sm:text-sm truncate">Filter students by different criteria</CardDescription>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                        <Button
                          variant={filters.degreeType === "BACHELOR" ? "default" : "outline"}
                          size="sm"
                          onClick={() => handleFilterChange("degreeType", "BACHELOR")}
                          className="h-8 sm:h-9 text-xs sm:text-sm"
                        >
                          Bachelor
                        </Button>
                        <Button
                          variant={filters.degreeType === "MASTER" ? "default" : "outline"}
                          size="sm"
                          onClick={() => handleFilterChange("degreeType", "MASTER")}
                          className="h-8 sm:h-9 text-xs sm:text-sm"
                        >
                          Master
                        </Button>
                        <Button
                          variant={!filters.degreeType ? "default" : "outline"}
                          size="sm"
                          onClick={() => handleFilterChange("degreeType", "all")}
                          className="h-8 sm:h-9 text-xs sm:text-sm"
                        >
                          All
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-2 sm:gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 auto-rows-max">
                      <div className="relative sm:col-span-2">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          placeholder="Search students..."
                          value={searchQuery}
                          onChange={(e) => {
                            setSearchQuery(e.target.value)
                            setCurrentPage(1)
                          }}
                          className="pl-9 h-10 sm:h-11 border-input bg-background text-sm"
                        />
                      </div>

                      <Select
                        value={filters.faculty || "all"}
                        onValueChange={(value) => handleFilterChange("faculty", value)}
                      >
                        <SelectTrigger className="h-10 sm:h-11 border-input bg-background text-sm">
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

                      <Select
                        value={filters.degreeType || "all"}
                        onValueChange={(value) => handleFilterChange("degreeType", value)}
                      >
                        <SelectTrigger className="h-10 sm:h-11 border-input bg-background text-sm">
                          <SelectValue placeholder="All Degrees" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Degrees</SelectItem>
                          <SelectItem value="BACHELOR">Bachelor</SelectItem>
                          <SelectItem value="MASTER">Master</SelectItem>
                        </SelectContent>
                      </Select>

                      <Select
                        value={filters.shift || "all"}
                        onValueChange={(value) => handleFilterChange("shift", value)}
                      >
                        <SelectTrigger className="h-10 sm:h-11 border-input bg-background text-sm">
                          <SelectValue placeholder="All Shifts" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Shifts</SelectItem>
                          <SelectItem value="M">Morning</SelectItem>
                          <SelectItem value="A">Afternoon</SelectItem>
                          <SelectItem value="E">Evening</SelectItem>
                        </SelectContent>
                      </Select>

                      <Select
                        value={filters.semester?.toString() || "all"}
                        onValueChange={(value) => handleFilterChange("semester", value)}
                      >
                        <SelectTrigger className="h-10 sm:h-11 border-input bg-background text-sm">
                          <SelectValue placeholder="All Semesters" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Semesters</SelectItem>
                          <SelectItem value="1">Semester 1</SelectItem>
                          <SelectItem value="2">Semester 2</SelectItem>
                          <SelectItem value="3">Semester 3</SelectItem>
                          <SelectItem value="4">Semester 4</SelectItem>
                          <SelectItem value="5">Semester 5</SelectItem>
                          <SelectItem value="6">Semester 6</SelectItem>
                          <SelectItem value="7">Semester 7</SelectItem>
                          <SelectItem value="8">Semester 8 (Department)</SelectItem>
                          <SelectItem value="9">Semester 9 (Department)</SelectItem>
                        </SelectContent>
                      </Select>

                      <Button
                        variant="outline"
                        onClick={() => {
                          setSearchQuery("")
                          dispatch(clearFilters())
                          setCurrentPage(1)
                        }}
                        className="h-10 sm:h-11 border-input hover:bg-accent hover:text-accent-foreground text-sm sm:col-span-2 lg:col-span-4"
                      >
                        <Filter className="mr-2 h-4 w-4" />
                        Clear All
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Student List Card */}
                <Card className="border bg-card/50 backdrop-blur-sm">
                  <CardHeader className="pb-3 sm:pb-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="min-w-0">
                        <CardTitle className="text-base sm:text-lg text-foreground">Student List</CardTitle>
                        <CardDescription className="text-xs sm:text-sm">
                          Showing {startIndex + 1}-{Math.min(endIndex, filteredStudents.length)} of{" "}
                          {filteredStudents.length}
                        </CardDescription>
                      </div>
                      <Badge variant="secondary" className="bg-primary/10 text-primary border-0 px-3 py-1 w-fit text-xs sm:text-sm flex-shrink-0">
                        {filteredStudents.length} Students
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0 overflow-x-auto">
                    <div className="w-full">
                      <div className="min-w-[760px]">
                        <table className="w-full text-xs sm:text-sm">
                          <thead className="bg-muted/50 border-b sticky top-0">
                            <tr>
                              <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-xs sm:text-sm font-semibold text-foreground">Student</th>
                              <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-xs sm:text-sm font-semibold text-foreground hidden sm:table-cell">Contact</th>
                              <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-xs sm:text-sm font-semibold text-foreground">Faculty</th>
                              <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-xs sm:text-sm font-semibold text-foreground">Scholarship</th>
                              <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-xs sm:text-sm font-semibold text-foreground">Semester</th>
                              <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-xs sm:text-sm font-semibold text-foreground hidden lg:table-cell">Shift</th>
                              <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-xs sm:text-sm font-semibold text-foreground">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {filteredStudents.length === 0 ? (
                              <tr>
                                <td colSpan={7} className="px-4 py-8 sm:py-12 text-center">
                                  <div className="flex flex-col items-center justify-center">
                                    <Users className="h-8 w-8 sm:h-12 sm:w-12 text-muted-foreground/50 mb-2 sm:mb-3" />
                                    <p className="text-foreground font-medium text-sm">No students found</p>
                                    <p className="text-muted-foreground text-xs sm:text-sm mt-1">Try adjusting your search or filters</p>
                                  </div>
                                </td>
                              </tr>
                            ) : (
                              paginatedStudents.map((student) => (
                                <tr key={student.studentCode} className="hover:bg-muted/30 transition-colors">
                                  <td className="px-2 sm:px-4 py-2 sm:py-3">
                                    <div className="min-w-0">
                                      <div className="font-semibold text-foreground text-xs sm:text-sm truncate">{student.name}</div>
                                      <div className="text-xs text-muted-foreground font-mono truncate">{student.studentCode}</div>
                                    </div>
                                  </td>
                                  <td className="px-2 sm:px-4 py-2 sm:py-3 hidden sm:table-cell">
                                    <div className="flex items-center gap-1 text-xs sm:text-sm text-muted-foreground whitespace-nowrap">
                                      <Phone className="h-3 w-3 sm:h-4 sm:w-4 flex-shrink-0" />
                                      <span className="truncate">{student.phone || "N/A"}</span>
                                    </div>
                                  </td>
                                  <td className="px-2 sm:px-4 py-2 sm:py-3">
                                    <Badge variant="outline" className="bg-muted text-foreground border-0 text-xs truncate">
                                      {student.faculty}
                                    </Badge>
                                  </td>
                                  <td className="px-2 sm:px-4 py-2 sm:py-3">
                                    <div className="flex items-center gap-1 flex-wrap">
                                      <Badge
                                        variant={student.isScholarship ? "default" : "secondary"}
                                        className={
                                          student.isScholarship
                                            ? "bg-green-500/10 text-green-700 dark:text-green-400 border-0 text-xs flex-shrink-0"
                                            : "bg-muted text-muted-foreground border-0 text-xs flex-shrink-0"
                                        }
                                      >
                                        {student.isScholarship ? "Yes" : "No"}
                                      </Badge>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleToggleScholarship(student)}
                                        className="h-6 sm:h-8 text-xs border-input hover:bg-accent hover:text-accent-foreground px-2"
                                      >
                                        Toggle
                                      </Button>
                                    </div>
                                  </td>
                                  <td className="px-2 sm:px-4 py-2 sm:py-3">
                                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                      <BookOpen className="h-3 w-3 flex-shrink-0" />
                                      <span>Sem {student.currentSemester}</span>
                                    </div>
                                  </td>
                                  <td className="px-2 sm:px-4 py-2 sm:py-3 hidden lg:table-cell">
                                    <Badge
                                      variant="outline"
                                      className={
                                        student.shift === "M"
                                          ? "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-0 text-xs"
                                          : student.shift === "A"
                                            ? "bg-orange-500/10 text-orange-700 dark:text-orange-400 border-0 text-xs"
                                            : "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-0 text-xs"
                                      }
                                    >
                                      {student.shift === "M" ? "Morning" : student.shift === "A" ? "Afternoon" : "Evening"}
                                    </Badge>
                                  </td>
                                  <td className="px-2 sm:px-4 py-2 sm:py-3">
                                    <div className="flex gap-1">
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleEdit(student)}
                                        className="h-6 sm:h-8 text-xs border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400 hover:bg-blue-500/10 px-2"
                                      >
                                        <Edit className="h-3 w-3 mr-1 flex-shrink-0" />
                                        <span className="hidden sm:inline">Edit</span>
                                      </Button>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleDelete(student)}
                                        className="h-6 sm:h-8 text-xs border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-500/10 px-2"
                                      >
                                        <Trash2 className="h-3 w-3 mr-1 flex-shrink-0" />
                                        <span className="hidden sm:inline">Delete</span>
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {filteredStudents.length > 0 && (
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-2 sm:px-4 py-3 sm:py-4 border-t bg-muted/30">
                        <div className="text-xs sm:text-sm text-muted-foreground text-center sm:text-left">
                          Page {currentPage} of {totalPages}
                        </div>
                        <div className="flex gap-2 justify-center sm:justify-start">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                            disabled={currentPage === 1}
                            className="h-8 sm:h-9 text-xs px-2 sm:px-3"
                          >
                            <ChevronLeft className="h-3 w-3 sm:h-4 sm:w-4 mr-1 flex-shrink-0" />
                            <span className="hidden sm:inline">Previous</span>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                            disabled={currentPage === totalPages}
                            className="h-8 sm:h-9 text-xs px-2 sm:px-3"
                          >
                            <span className="hidden sm:inline">Next</span>
                            <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4 ml-1 flex-shrink-0" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </div>

        {/* Modals */}
        <CreateStudentForm open={createModalOpen} onOpenChange={setCreateModalOpen} />
        <EditStudentForm
          open={editModalOpen}
          onOpenChange={(open) => {
            setEditModalOpen(open)
            if (!open) setEditingStudent(null)
          }}
          student={editingStudent}
          onSuccess={(updated) => {
            dispatch(updateStudent(updated as Student))
          }}
        />
        <AlertDialog open={deleteDialogOpen} onOpenChange={(open) => {
          setDeleteDialogOpen(open)
          if (!open) setStudentToDelete(null)
        }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete student</AlertDialogTitle>
              <AlertDialogDescription>
                {studentToDelete
                  ? `This will permanently remove ${studentToDelete.name} (${studentToDelete.studentCode}) and their record. This action cannot be undone.`
                  : "This action cannot be undone."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </AdminLayout>
    </ProtectedRoute>
  )
}
