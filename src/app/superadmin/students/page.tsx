"use client"

import { useState, useEffect } from "react"
import { Search, Edit, Trash2, Users, Filter, BookOpen, Clock, Building, Phone, GraduationCap, ChevronLeft, ChevronRight } from "lucide-react"
import { apiClient } from "@/lib/api/client"
import { useAppDispatch, useAppSelector } from "@/redux/hooks"
import { setStudents, Student, removeStudent, updateStudent } from "@/redux/slices/studentsSlice"
import { ProtectedRoute } from "@/components/protected-route"
import { SuperadminLayout } from "@/components/superadmin-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { EditStudentForm } from "@/components/edit-student-form"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export default function SuperadminStudentsPage() {
  const dispatch = useAppDispatch()
  const { students } = useAppSelector((state) => state.students)
  const [searchQuery, setSearchQuery] = useState("")
  const [loading, setLoading] = useState(false)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editingStudent, setEditingStudent] = useState<Student | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [filters, setFilters] = useState({ faculty: "", shift: "", semester: "" })
  const [degreeFilter, setDegreeFilter] = useState<"" | "BACHELOR" | "MASTER">("")

  const ITEMS_PER_PAGE = 10

  useEffect(() => {
    async function fetchStudents() {
      setLoading(true)

      const response = await apiClient.get<Student[]>("/api/superadmin/students")

      if (response.success && response.data) {
        const studentsData = Array.isArray(response.data) ? response.data : []
        dispatch(setStudents(studentsData))
      }

      setLoading(false)
    }

    fetchStudents()
  }, [dispatch])

  const filteredStudents = students.filter((student) => {
    const matchesSearch =
      searchQuery === "" ||
      student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.studentCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.phone?.toLowerCase().includes(searchQuery.toLowerCase())

    const matchesFaculty = !filters.faculty || student.faculty === filters.faculty
    const matchesShift = !filters.shift || student.shift === filters.shift
    const matchesSemester = !filters.semester || student.currentSemester.toString() === filters.semester
    const matchesDegree = !degreeFilter || student.degreeType === degreeFilter

    return matchesSearch && matchesFaculty && matchesShift && matchesSemester && matchesDegree
  })

  const totalPages = Math.ceil(filteredStudents.length / ITEMS_PER_PAGE)
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
  const endIndex = startIndex + ITEMS_PER_PAGE
  const paginatedStudents = filteredStudents.slice(startIndex, endIndex)

  function handleFilterChange(key: string, value: string) {
    if (value === "all") {
      setFilters({ ...filters, [key]: "" })
    } else {
      setFilters({ ...filters, [key]: value })
    }
    setCurrentPage(1)
  }

  function handleEdit(student: Student) {
    setEditingStudent(student)
    setEditModalOpen(true)
  }

  async function handleDelete(student: Student) {
    toast(`Delete ${student.name} (${student.studentCode})?`, {
      description: "This action cannot be undone.",
      action: {
        label: "Delete",
        onClick: async () => {
          try {
            const response = await apiClient.delete(`/api/superadmin/students/${encodeURIComponent(student.studentCode)}`)
            if (response.success) {
              dispatch(removeStudent(student.studentCode))
              toast.success(`Student ${student.name} has been deleted successfully`)
            } else {
              const errorMessage = typeof response.error === 'string' ? response.error : response.error?.message || "Failed to delete student"
              toast.error(errorMessage)
            }
          } catch (error) {
            console.error("Delete student failed:", error)
            toast.error("Failed to delete student. Please try again.")
          }
        }
      }
    })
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
        <div className="min-h-screen bg-background overflow-x-hidden">
          {/* Fixed Header */}
          <div className="fixed top-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-lg border-b supports-backdrop-blur:bg-background/60">
            <div className="w-full px-4 sm:px-6 py-4 mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-gradient-to-r from-primary to-primary/80 rounded-xl shadow-lg">
                    <Users className="h-6 w-6 text-primary-foreground" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-foreground">All Students</h1>
                    <p className="text-muted-foreground">System-wide student overview</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="pt-32 sm:pt-28">
            <div className="w-full px-4 sm:px-6 py-6 mx-auto max-w-7xl">
              <div className="space-6 w-full">
                {/* Stats Cards - Improved responsiveness */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
                  <Card className="border bg-card/50 backdrop-blur-sm lg:col-span-2">
                    <CardContent className="p-4 sm:p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">All Students</h1>
                          <p className="text-muted-foreground text-sm sm:text-base">System-wide student overview</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border bg-card/50 backdrop-blur-sm">
                    <CardContent className="p-4 sm:p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs sm:text-sm font-medium text-muted-foreground">Total Students</p>
                          <p className="text-xl sm:text-2xl font-bold text-foreground">{students.length}</p>
                        </div>
                        <div className="p-2 sm:p-3 bg-primary/10 rounded-lg">
                          <Users className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border bg-card/50 backdrop-blur-sm">
                    <CardContent className="p-4 sm:p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs sm:text-sm font-medium text-muted-foreground">Scholarship</p>
                          <p className="text-xl sm:text-2xl font-bold text-foreground">
                            {students.filter((s) => s.isScholarship).length}
                          </p>
                        </div>
                        <div className="p-2 sm:p-3 bg-green-500/10 rounded-lg">
                          <GraduationCap className="h-5 w-5 sm:h-6 sm:w-6 text-green-600 dark:text-green-400" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border bg-card/50 backdrop-blur-sm">
                    <CardContent className="p-4 sm:p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs sm:text-sm font-medium text-muted-foreground">Active</p>
                          <p className="text-xl sm:text-2xl font-bold text-foreground">
                            {students.filter((s) => s.isActive).length}
                          </p>
                        </div>
                        <div className="p-2 sm:p-3 bg-emerald-500/10 rounded-lg">
                          <Clock className="h-5 w-5 sm:h-6 sm:w-6 text-emerald-600 dark:text-emerald-400" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border bg-card/50 backdrop-blur-sm">
                    <CardContent className="p-4 sm:p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs sm:text-sm font-medium text-muted-foreground">Faculties</p>
                          <p className="text-xl sm:text-2xl font-bold text-foreground">
                            {new Set(students.map((s) => s.faculty)).size}
                          </p>
                        </div>
                        <div className="p-2 sm:p-3 bg-purple-500/10 rounded-lg">
                          <Building className="h-5 w-5 sm:h-6 sm:w-6 text-purple-600 dark:text-purple-400" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Filters Card */}
                <Card className="border bg-card/50 backdrop-blur-sm w-full">
                  <CardHeader className="pb-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-orange-500/10 rounded-lg">
                          <Filter className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                        </div>
                        <div>
                          <CardTitle className="text-lg sm:text-xl text-foreground">Filters</CardTitle>
                          <CardDescription className="text-sm sm:text-base">Filter students by different criteria</CardDescription>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant={degreeFilter === "BACHELOR" ? "default" : "outline"}
                          size="sm"
                          onClick={() => { setDegreeFilter("BACHELOR"); setCurrentPage(1) }}
                          className="h-9"
                        >
                          Bachelor
                        </Button>
                        <Button
                          variant={degreeFilter === "MASTER" ? "default" : "outline"}
                          size="sm"
                          onClick={() => { setDegreeFilter("MASTER"); setCurrentPage(1) }}
                          className="h-9"
                        >
                          Master
                        </Button>
                        <Button
                          variant={degreeFilter === "" ? "default" : "outline"}
                          size="sm"
                          onClick={() => { setDegreeFilter(""); setCurrentPage(1) }}
                          className="h-9"
                        >
                          All
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                      <div className="relative sm:col-span-2 lg:col-span-2 xl:col-span-2">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          placeholder="Search students by name, code, or phone..."
                          value={searchQuery}
                          onChange={(e) => {
                            setSearchQuery(e.target.value)
                            setCurrentPage(1)
                          }}
                          className="pl-9 h-11 border-input bg-background"
                        />
                      </div>

                      <Select
                        value={filters.faculty || "all"}
                        onValueChange={(value) => handleFilterChange("faculty", value)}
                      >
                        <SelectTrigger className="h-11 border-input bg-background">
                          <SelectValue placeholder="All Faculties" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Faculties</SelectItem>
                          <SelectItem value="FCIT">FCIT</SelectItem>
                          <SelectItem value="FBM">FBM</SelectItem>
                          <SelectItem value="FSS">FSS</SelectItem>
                          <SelectItem value="FHS">FHS</SelectItem>
                          <SelectItem value="FL">FL</SelectItem>
                        </SelectContent>
                      </Select>

                      <Select
                        value={filters.shift || "all"}
                        onValueChange={(value) => handleFilterChange("shift", value)}
                      >
                        <SelectTrigger className="h-11 border-input bg-background">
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
                        <SelectTrigger className="h-11 border-input bg-background">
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
                          setFilters({ faculty: "", shift: "", semester: "" })
                          setCurrentPage(1)
                        }}
                        className="h-11 border-input hover:bg-accent hover:text-accent-foreground sm:col-span-2 lg:col-span-4 xl:col-span-5"
                      >
                        <Filter className="mr-2 h-4 w-4" />
                        Clear All Filters
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Students Table */}
                <Card className="border bg-card/50 backdrop-blur-sm">
                  <CardHeader className="pb-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div>
                        <CardTitle className="text-lg sm:text-xl text-foreground">Student List</CardTitle>
                        <CardDescription className="text-sm sm:text-base">
                          Showing {startIndex + 1}-{Math.min(endIndex, filteredStudents.length)} of{" "}
                          {filteredStudents.length} students
                        </CardDescription>
                      </div>
                      <Badge variant="secondary" className="bg-primary/10 text-primary border-0 px-3 py-1 w-fit text-sm">
                        {filteredStudents.length} Students
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    {/* Responsive Table  */}
                    <div className="w-full overflow-x-auto">
                      <div className="min-w-full">
                        <table className="w-full">
                          <thead className="bg-muted/50 border-b">
                            <tr>
                              <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-foreground">Student</th>
                              <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-foreground hidden sm:table-cell">
                                Contact
                              </th>
                              <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-foreground">Faculty</th>
                              <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-foreground">Scholarship</th>
                              <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-foreground hidden md:table-cell">
                                Semester
                              </th>
                              <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-foreground hidden lg:table-cell">
                                Shift
                              </th>
                              <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-foreground">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {filteredStudents.length === 0 ? (
                              <tr>
                                <td colSpan={7} className="px-4 py-12 text-center">
                                  <div className="flex flex-col items-center justify-center">
                                    <Users className="h-10 w-10 sm:h-12 sm:w-12 text-muted-foreground/50 mb-3" />
                                    <p className="text-foreground font-medium text-sm sm:text-base">No students found</p>
                                    <p className="text-muted-foreground text-xs sm:text-sm mt-1">
                                      Try adjusting your search or filters
                                    </p>
                                  </div>
                                </td>
                              </tr>
                            ) : (
                              paginatedStudents.map((student) => (
                                <tr key={student.studentCode} className="hover:bg-muted/30 transition-colors">
                                  <td className="px-3 sm:px-4 py-3">
                                    <div>
                                      <div className="font-semibold text-foreground text-sm sm:text-base">{student.name}</div>
                                      <div className="text-xs sm:text-sm text-muted-foreground font-mono">
                                        {student.studentCode}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-3 sm:px-4 py-3 hidden sm:table-cell">
                                    <div className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
                                      <Phone className="h-3 w-3 sm:h-4 sm:w-4" />
                                      {student.phone || "Not provided"}
                                    </div>
                                  </td>
                                  <td className="px-3 sm:px-4 py-3">
                                    <Badge variant="outline" className="bg-muted text-foreground border-0 text-xs">
                                      {student.faculty}
                                    </Badge>
                                  </td>
                                  <td className="px-3 sm:px-4 py-3">
                                    <div className="flex items-center gap-1 sm:gap-2">
                                      <Badge
                                        variant={student.isScholarship ? "default" : "secondary"}
                                        className={
                                          student.isScholarship
                                            ? "bg-green-500/10 text-green-700 dark:text-green-400 border-0 text-xs"
                                            : "bg-muted text-muted-foreground border-0 text-xs"
                                        }
                                      >
                                        {student.isScholarship ? "Yes" : "No"}
                                      </Badge>
                                    </div>
                                  </td>
                                  <td className="px-3 sm:px-4 py-3 hidden md:table-cell">
                                    <div className="flex items-center gap-2">
                                      <BookOpen className="h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
                                      <span className="text-xs sm:text-sm text-muted-foreground">
                                        Sem {student.currentSemester}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="px-3 sm:px-4 py-3 hidden lg:table-cell">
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
                                      {student.shift === "M"
                                        ? "Morning"
                                        : student.shift === "A"
                                          ? "Afternoon"
                                          : "Evening"}
                                    </Badge>
                                  </td>
                                  <td className="px-3 sm:px-4 py-3">
                                    <div className="flex gap-1 sm:gap-2">
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleEdit(student)}
                                        className="h-7 sm:h-8 text-xs border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400 hover:bg-blue-500/10"
                                      >
                                        <Edit className="h-3 w-3 mr-1" />
                                        Edit
                                      </Button>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleDelete(student)}
                                        className="h-7 sm:h-8 text-xs border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-500/10"
                                      >
                                        <Trash2 className="h-3 w-3 mr-1" />
                                        Delete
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
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-3 sm:px-4 py-4 border-t bg-muted/30">
                        <div className="text-xs sm:text-sm text-muted-foreground text-center sm:text-left">
                          Page {currentPage} of {totalPages}
                        </div>
                        <div className="flex gap-2 justify-center sm:justify-start">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                            disabled={currentPage === 1}
                            className="h-8 sm:h-9 text-xs"
                          >
                            <ChevronLeft className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                            Previous
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                            disabled={currentPage === totalPages}
                            className="h-8 sm:h-9 text-xs"
                          >
                            Next
                            <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4 ml-1" />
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

        {/* Edit Student Modal */}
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
          apiPrefix="superadmin"
        />
      </SuperadminLayout>
    </ProtectedRoute>
  )
}
