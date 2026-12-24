"use client"

import { useState, useEffect, useCallback } from "react"
import { CreateCourseDialog } from "@/components/create-course-dialog"
import { EditCourseDialog } from "@/components/edit-course-dialog"
import { ProtectedRoute } from "@/components/protected-route"
import { AdminLayout } from "@/components/admin-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Plus, Edit, Trash2, ChevronDown, ChevronRight, BookOpen, Clock, User, Building, GraduationCap } from 'lucide-react'
import { apiClient } from "@/lib/api/client"
import { toast } from "sonner"

interface Course {
  id: string
  courseCode: string
  name: string
  credits: number
  semesterOffered: number
  lecturerName?: string
  lecturerEmail?: string
  lecturerPhone?: string
  isActive: boolean
  faculty: {
    id: string
    code: string
    name: string
    displayName: string
  }
  department?: {
    id: string
    code: string
    name: string
  }
}

interface Faculty {
  id: string
  code: string
  name: string
  displayName: string
}

function AdminCoursesPage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [loading, setLoading] = useState(true)
  const [degree, setDegree] = useState<"BACHELOR" | "MASTER">("BACHELOR")
  const [selectedFaculty, setSelectedFaculty] = useState<string>("ALL")
  const [expandedSemesters, setExpandedSemesters] = useState<Set<string>>(new Set())
  const [expandedDepartments, setExpandedDepartments] = useState<Set<string>>(new Set())

  const fetchInitialData = useCallback(async () => {
    try {
      setLoading(true)
      
      // Fetch faculties
      const facultiesResponse = await apiClient.get(`/api/admin/faculties?degree=${degree}`)
      if (facultiesResponse.success && facultiesResponse.data) {
        setFaculties(facultiesResponse.data as Faculty[])
        // Default to ALL faculties view
        setSelectedFaculty("ALL")
      }

    } catch (error) {
      console.error("Error fetching initial data:", error)
      toast.error("Failed to load initial data")
    } finally {
      setLoading(false)
    }
  }, [degree])

  const fetchCourses = useCallback(async () => {
    try {
      setLoading(true)
      const endpoint = selectedFaculty === "ALL"
        ? `/api/admin/courses?degree=${degree}`
        : `/api/admin/courses?facultyId=${encodeURIComponent(selectedFaculty)}`
      const response = await apiClient.get(endpoint)
      if (response.success && response.data) {
        setCourses(response.data as Course[])
      }
    } catch (error) {
      console.error("Error fetching courses:", error)
      toast.error("Failed to load courses")
    } finally {
      setLoading(false)
    }
  }, [selectedFaculty, degree])

  useEffect(() => {
    fetchInitialData()
  }, [fetchInitialData])

  useEffect(() => {
    fetchCourses()
  }, [selectedFaculty, degree, fetchCourses])

  const toggleSemester = (semester: number) => {
    const key = `${selectedFaculty}-sem-${semester}`
    const newExpanded = new Set(expandedSemesters)
    
    if (newExpanded.has(key)) {
      newExpanded.delete(key)
    } else {
      newExpanded.add(key)
    }
    
    setExpandedSemesters(newExpanded)
  }

  const toggleDepartment = (departmentId: string) => {
    const newExpanded = new Set(expandedDepartments)
    
    if (newExpanded.has(departmentId)) {
      newExpanded.delete(departmentId)
    } else {
      newExpanded.add(departmentId)
    }
    
    setExpandedDepartments(newExpanded)
  }

  const isSemesterExpanded = (semester: number) => {
    return expandedSemesters.has(`${selectedFaculty}-sem-${semester}`)
  }

  const isDepartmentExpanded = (departmentId: string) => {
    return expandedDepartments.has(departmentId)
  }

  // Group courses by semester and department
  const groupedCourses = courses.reduce((acc: Record<string, Record<string, Course[]>>, course) => {
    const semester = course.semesterOffered
    const departmentId = course.department?.id || 'no-department'
    
    if (!acc[semester]) {
      acc[semester] = {}
    }
    
    if (!acc[semester][departmentId]) {
      acc[semester][departmentId] = []
    }
    
    acc[semester][departmentId].push(course)
    return acc
  }, {})

  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  type EditingCourse = Course & { facultyId: string; departmentId?: string }
  const [editingCourse, setEditingCourse] = useState<EditingCourse | null>(null)

  const handleAddCourse = () => {
    setCreateOpen(true)
  }

  const handleEditCourse = (courseId: string) => {
    const course = courses.find(c => c.id === courseId)
    if (course) {
      const prepared: EditingCourse = {
        ...course,
        facultyId: course.faculty.id,
        departmentId: course.department?.id,
      }
      setEditingCourse(prepared)
      setEditOpen(true)
    }
  }

  const handleDeleteCourse = async (courseId: string) => {
    toast("Delete this course?", {
      description: "This action cannot be undone.",
      action: {
        label: "Delete",
        onClick: async () => {
          try {
            const response = await apiClient.delete(`/api/admin/courses/${courseId}`)
            if (response.success) {
              toast.success("Course deleted successfully")
              fetchCourses()
            } else {
              toast.error(typeof response.error === 'string' ? response.error : "Failed to delete course")
            }
          } catch (error) {
            console.error("Error deleting course:", error)
            toast.error("Failed to delete course")
          }
        }
      }
    })
  }

  const getCourseStats = () => {
    const totalCourses = courses.length
    const activeCourses = courses.filter(c => c.isActive).length
    const totalCredits = courses.reduce((sum, c) => sum + c.credits, 0)
    const averageCredits = totalCourses > 0 ? (totalCredits / totalCourses).toFixed(1) : '0'
    
    return { totalCourses, activeCourses, totalCredits, averageCredits }
  }

  const stats = getCourseStats()

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Course and Time Table</h1>
            <p className="text-slate-600 mt-1">Manage courses and create semester timetables</p>
          </div>
          <Button onClick={handleAddCourse} className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add Course
          </Button>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="bg-white shadow-sm hover:shadow-md transition-shadow duration-300">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                Total Courses
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{stats.totalCourses}</div>
            </CardContent>
          </Card>

          <Card className="bg-white shadow-sm hover:shadow-md transition-shadow duration-300">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                <GraduationCap className="h-4 w-4" />
                Active Courses
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.activeCourses}</div>
            </CardContent>
          </Card>

          <Card className="bg-white shadow-sm hover:shadow-md transition-shadow duration-300">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Total Credits
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{stats.totalCredits}</div>
            </CardContent>
          </Card>

          <Card className="bg-white shadow-sm hover:shadow-md transition-shadow duration-300">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                Avg Credits
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{stats.averageCredits}</div>
            </CardContent>
          </Card>
        </div>

        <Card className="bg-white shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <Building className="h-5 w-5" />
              Degree & Faculty
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {/* Degree Selection */}
              <div>
                <label className="text-sm font-medium text-slate-700 mb-3 block">Degree Level</label>
                <div className="flex gap-3">
                  <button
                    onClick={() => setDegree("BACHELOR")}
                    className={`px-6 py-2.5 rounded-lg font-medium text-sm transition-all duration-300 transform hover:scale-105 ${
                      degree === "BACHELOR"
                        ? "bg-blue-600 text-white shadow-lg shadow-blue-600/30"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    Bachelor
                  </button>
                  <button
                    onClick={() => setDegree("MASTER")}
                    className={`px-6 py-2.5 rounded-lg font-medium text-sm transition-all duration-300 transform hover:scale-105 ${
                      degree === "MASTER"
                        ? "bg-blue-600 text-white shadow-lg shadow-blue-600/30"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    Master
                  </button>
                </div>
              </div>

              {/* Faculty Selection */}
              <div>
                <label className="text-sm font-medium text-slate-700 mb-3 block">Select Faculty</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {/* All Faculties Option */}
                  <button
                    onClick={() => setSelectedFaculty("ALL")}
                    className={`p-4 rounded-lg border-2 font-medium text-sm transition-all duration-300 transform hover:scale-105 flex items-center justify-center gap-2 ${
                      selectedFaculty === "ALL"
                        ? "border-blue-600 bg-blue-50 text-blue-700 shadow-lg shadow-blue-600/20"
                        : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                    }`}
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>All Faculties</span>
                  </button>

                  {/* Individual Faculty Options */}
                  {faculties.map((faculty) => (
                    <button
                      key={faculty.id}
                      onClick={() => setSelectedFaculty(faculty.id)}
                      className={`p-4 rounded-lg border-2 font-medium text-sm transition-all duration-300 transform hover:scale-105 flex items-center justify-center gap-2 text-center ${
                        selectedFaculty === faculty.id
                          ? "border-blue-600 bg-blue-50 text-blue-700 shadow-lg shadow-blue-600/20"
                          : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                      }`}
                    >
                      <Building className="h-4 w-4 flex-shrink-0" />
                      <span>{faculty.displayName}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Timetable Section moved to /admin/timetable */}

        {/* Course Organization */}
        {selectedFaculty && (
          <div className="space-y-4">
            {Object.keys(groupedCourses).length === 0 ? (
              <Card className="bg-white shadow-sm">
                <CardContent className="text-center py-12">
                  <BookOpen className="h-12 w-12 mx-auto mb-4 text-slate-300" />
                  <p className="text-lg text-slate-600">
                    {loading ? "Loading courses..." : "No courses found"}
                  </p>
                  {!loading && (
                    <Button onClick={handleAddCourse} className="mt-4" variant="outline">
                      <Plus className="h-4 w-4 mr-2" />
                      Add First Course
                    </Button>
                  )}
                </CardContent>
              </Card>
            ) : (
              // Semesters (Regular organization)
              [...Array(Math.min(7, degree === "MASTER" ? 5 : 9))].map((_, index) => {
                const semester = index + 1
                const semesterCourses = groupedCourses[semester] || {}
                const hasCourses = Object.keys(semesterCourses).length > 0
                const isExpanded = isSemesterExpanded(semester)
                
                return (
                  <Card key={semester} className="bg-white shadow-sm hover:shadow-md transition-shadow duration-300">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-lg font-semibold flex items-center gap-2">
                          <BookOpen className="h-5 w-5" />
                          Semester {semester}
                          {hasCourses && (
                            <Badge variant="secondary" className="ml-2 animate-pulse">
                              {Object.values(semesterCourses).flat().length} courses
                            </Badge>
                          )}
                        </CardTitle>
                        {hasCourses && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleSemester(semester)}
                            className="flex items-center gap-1 transition-transform duration-300"
                          >
                            {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            {isExpanded ? "Collapse" : "Expand"}
                          </Button>
                        )}
                      </div>
                    </CardHeader>
                    
                    {isExpanded && hasCourses && (
                      <CardContent className="animate-in fade-in slide-in-from-top-2 duration-300">
                        <div className="space-y-4">
                          {Object.keys(semesterCourses).map((departmentId) => {
                            const departmentCourses = semesterCourses[departmentId]
                            const sampleCourse = departmentCourses?.[0]
                            const departmentName = sampleCourse?.department?.name || 'General Courses'
                            
                            return (
                              <div key={departmentId} className="border border-slate-200 rounded-lg p-4 hover:shadow-md transition-shadow duration-300">
                                <div className="flex items-center justify-between mb-3">
                                  <h4 className="font-medium text-slate-800 flex items-center gap-2">
                                    <Building className="h-4 w-4" />
                                    {departmentName}
                                  </h4>
                                  <Badge variant="outline">{departmentCourses.length} courses</Badge>
                                </div>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {departmentCourses.map((course: Course) => (
                                    <CourseCard
                                      key={course.id}
                                      course={course}
                                      onEdit={handleEditCourse}
                                      onDelete={handleDeleteCourse}
                                    />
                                  ))}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </CardContent>
                    )}
                  </Card>
                )
              })
            )}

            {/* Semesters 8-9 (Department-based organization for Bachelor) */}
            {degree === "BACHELOR" && [8, 9].map((semester) => {
              const semesterCourses = groupedCourses[semester] || {}
              const hasCourses = Object.keys(semesterCourses).length > 0
              const isExpanded = isSemesterExpanded(semester)
              
              return (
                <Card key={semester} className="bg-white shadow-sm hover:shadow-md transition-shadow duration-300">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg font-semibold flex items-center gap-2">
                        <GraduationCap className="h-5 w-5" />
                        Semester {semester} (Department Specialization)
                        {hasCourses && (
                          <Badge variant="secondary" className="ml-2 animate-pulse">
                            {Object.values(semesterCourses).flat().length} courses
                          </Badge>
                        )}
                      </CardTitle>
                      {hasCourses && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleSemester(semester)}
                          className="flex items-center gap-1 transition-transform duration-300"
                        >
                          {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          {isExpanded ? "Collapse" : "Expand"}
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  
                  {isExpanded && hasCourses && (
                    <CardContent className="animate-in fade-in slide-in-from-top-2 duration-300">
                      <div className="space-y-4">
                        {Object.keys(semesterCourses).map((departmentId) => {
                          const departmentCourses = semesterCourses[departmentId]
                          const sampleCourse = departmentCourses?.[0]
                          const departmentName = sampleCourse?.department?.name || 'General Courses'
                          const isDeptExpanded = isDepartmentExpanded(departmentId)
                          
                          return (
                            <div key={departmentId} className="border border-slate-200 rounded-lg">
                              <div className="flex items-center justify-between p-4 bg-slate-50 hover:bg-slate-100 transition-colors duration-300">
                                <h4 className="font-medium text-slate-800 flex items-center gap-2">
                                  <Building className="h-4 w-4" />
                                  {departmentName}
                                  <Badge variant="outline">{departmentCourses.length} courses</Badge>
                                </h4>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => toggleDepartment(departmentId)}
                                  className="flex items-center gap-1 transition-transform duration-300"
                                >
                                  {isDeptExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                </Button>
                              </div>
                              
                              {isDeptExpanded && (
                                <div className="p-4 border-t border-slate-200 animate-in fade-in slide-in-from-top-2 duration-300">
                                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                    {departmentCourses.map((course: Course) => (
                                      <CourseCard
                                        key={course.id}
                                        course={course}
                                        onEdit={handleEditCourse}
                                        onDelete={handleDeleteCourse}
                                      />
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </CardContent>
                  )}
                </Card>
              )
            })}
          </div>
        )}
        <CreateCourseDialog open={createOpen} onOpenChange={setCreateOpen} onSuccess={fetchCourses} />
        {editingCourse && (
          <EditCourseDialog
            open={editOpen}
            onOpenChange={(open) => {
              setEditOpen(open)
              if (!open) setEditingCourse(null)
            }}
            course={editingCourse}
            onSuccess={() => {
              fetchCourses()
              setEditOpen(false)
              setEditingCourse(null)
            }}
          />
        )}
      </div>
    </AdminLayout>
  )
}

// Course Card Component
function CourseCard({ 
  course, 
  onEdit, 
  onDelete 
}: { 
  course: Course
  onEdit: (id: string) => void
  onDelete: (id: string) => void
}) {
  return (
    <div className="border border-slate-200 rounded-lg p-4 hover:shadow-lg hover:border-blue-300 transition-all duration-300 bg-white transform hover:scale-105">
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1">
          <h5 className="font-semibold text-slate-900 text-sm">{course.name}</h5>
          <p className="text-xs text-slate-600 font-mono">{course.courseCode}</p>
        </div>
        <Badge variant={course.isActive ? "default" : "secondary"} className="text-xs">
          {course.isActive ? "Active" : "Inactive"}
        </Badge>
      </div>
      
      <div className="space-y-1 mb-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Clock className="h-3 w-3" />
          {course.credits} credits
        </div>
        
        {course.lecturerName && (
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <User className="h-3 w-3" />
            {course.lecturerName}
          </div>
        )}
        
        {course.department && (
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Building className="h-3 w-3" />
            {course.department.name}
          </div>
        )}
      </div>
      
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => onEdit(course.id)}
          className="flex-1 text-xs transition-all duration-300 hover:bg-blue-50 hover:text-blue-700"
        >
          <Edit className="h-3 w-3 mr-1" />
          Edit
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onDelete(course.id)}
          className="flex-1 text-xs text-red-600 hover:text-red-700 transition-all duration-300 hover:bg-red-50"
        >
          <Trash2 className="h-3 w-3 mr-1" />
          Delete
        </Button>
      </div>
    </div>
  )
}

export default function AdminCoursesManagementPage() {
  return (
    <ProtectedRoute allowedRoles={["ADMIN", "SUPERADMIN"]}>
      <AdminCoursesPage />
    </ProtectedRoute>
  )
}
