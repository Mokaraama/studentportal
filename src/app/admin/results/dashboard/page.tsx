"use client"

import { useState, useEffect, useMemo, useCallback } from "react"
import { ProtectedRoute } from "@/components/protected-route"
import { AdminLayout } from "@/components/admin-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
// import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Search, Download, RefreshCw, Eye, EyeOff } from "lucide-react"

import { apiClient } from "@/lib/api/client"
import { calculateGrade } from "@/lib/ultis"
import { toast } from "sonner"

interface StudentResult {
  id: string
  studentCode: string
  studentName: string
  courseCode: string
  courseTitle: string
  courseCredits: number
  totalScore: number
  finalGrade: string
  semester: number
  academicYear: number
  faculty: string
  department: string
  shift: string
  phoneNumber?: string
  createdAt?: string
}

interface Faculty {
  id: string
  code?: string
  name?: string
  displayName?: string
}

interface Department {
  id: string
  code: string
  name: string
}

interface StudentInfo {
  studentCode: string
  name: string
  phone?: string
  faculty: string
  department?: string
  shift: string
}

function coursePoints(total: number | undefined): number {
  if (typeof total !== 'number') return 0
  return calculateGrade(total).gpa
}

// removed grade color usage; keep noop to avoid imports churn

function AdminResultsDashboard() {
  // State for filters
  const [degreeFilter, setDegreeFilter] = useState<"ALL" | "BACHELOR" | "MASTER">("ALL")
  // "all" means all faculties; empty string means no selection
  const [selectedFaculty, setSelectedFaculty] = useState<string>("all")
  const [selectedSemester, setSelectedSemester] = useState<string>("all")
  const [selectedShift, setSelectedShift] = useState<string>("all")
  const [selectedDepartment, setSelectedDepartment] = useState<string>("all")
  const [searchQuery, setSearchQuery] = useState<string>("")
  const [expandedSemesters, setExpandedSemesters] = useState<Record<number, boolean>>({})
  const [facultyPage, setFacultyPage] = useState<Record<string, number>>({})
  
  // State for data
  const [results, setResults] = useState<StudentResult[]>([])
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [students, setStudents] = useState<StudentInfo[]>([])
  const [studentCumulativeGPA, setStudentCumulativeGPA] = useState<Record<string, number>>({})
  
  // State for UI
  const [loading, setLoading] = useState<boolean>(false)
  const [showFilters, setShowFilters] = useState<boolean>(true)
  
  // Group results by student for better display
  const groupedResults = useMemo(() => {
    const grouped: { [key: string]: StudentInfo & { courses: StudentResult[] } } = {}
    
    results.forEach(result => {
      if (!grouped[result.studentCode]) {
        const student = students.find(s => s.studentCode === result.studentCode) || {
          studentCode: result.studentCode,
          name: result.studentName,
          phone: result.phoneNumber,
          faculty: result.faculty,
          department: result.department,
          shift: result.shift
        }
      
        
        grouped[result.studentCode] = {
          ...student,
          courses: []
        }
      }
      grouped[result.studentCode].courses.push(result)
    })
    
    return Object.values(grouped)
  }, [results, students])

  const groupedBySemester = useMemo(() => {
    const bySem = new Map<number, Array<StudentInfo & { courses: StudentResult[] }>>()
    groupedResults.forEach(student => {
      const map: { [key: number]: StudentResult[] } = {}
      student.courses.forEach(c => {
        if (degreeFilter === "MASTER" && c.semester > 5) return
        if (!map[c.semester]) map[c.semester] = []
        map[c.semester].push(c)
      })
      Object.keys(map).forEach(k => {
        const sem = parseInt(k)
        const arr = bySem.get(sem) || []
        arr.push({ ...student, courses: map[sem] })
        bySem.set(sem, arr)
      })
    })
    const semMeta: { sem: number; latest: number }[] = []
    bySem.forEach((students, sem) => {
      const latest = Math.max(...students.flatMap(s => s.courses.map(c => new Date(c.createdAt || 0).getTime())))
      semMeta.push({ sem, latest: isFinite(latest) ? latest : 0 })
    })
    const ordered = semMeta.sort((a, b) => b.latest - a.latest || b.sem - a.sem).map(({ sem }) => sem)
    return ordered.map(semester => ({ semester, students: bySem.get(semester) || [] }))
  }, [groupedResults, degreeFilter])
  
  // Filter and search logic
  const filteredResults = useMemo(() => {
    let filtered = groupedResults
    
    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(student => 
        student.studentCode.toLowerCase().includes(query) ||
        student.name.toLowerCase().includes(query) ||
        (student.phone && student.phone.includes(query))
      )
    }
    
    return filtered
  }, [groupedResults, searchQuery])
  
  // Calculate statistics
  const statistics = useMemo(() => {
    const totalStudents = filteredResults.length
    const totalCourses = results.length
    const avgScores = filteredResults.map(student => {
      const scores = student.courses.map(c => c.totalScore)
      return scores.reduce((sum, score) => sum + score, 0) / scores.length
    })
    const overallAverage = avgScores.length > 0 ? avgScores.reduce((sum, avg) => sum + avg, 0) / avgScores.length : 0
    
    const gradeDistribution = filteredResults.reduce((acc, student) => {
      student.courses.forEach(course => {
        acc[course.finalGrade] = (acc[course.finalGrade] || 0) + 1
      })
      return acc
    }, {} as { [key: string]: number })
    
    return {
      totalStudents,
      totalCourses,
      overallAverage: overallAverage.toFixed(1),
      gradeDistribution
    }
  }, [filteredResults, results])

  const fetchFaculties = useCallback(async () => {
    try {
      const url = degreeFilter === "ALL" ? "/api/admin/faculties" : `/api/admin/faculties?degree=${degreeFilter}`
      const response = await apiClient.get(url)
      if (response.success && response.data) {
        setFaculties(response.data as Faculty[])
      }
    } catch (error) {
      console.error("Error fetching faculties:", error)
      toast.error("Failed to fetch faculties")
    }
  }, [degreeFilter])

  const fetchDepartments = useCallback(async (facultyId: string) => {
    try {
      const params = new URLSearchParams()
      params.append("facultyId", facultyId)
      if (degreeFilter !== "ALL") params.append("degree", degreeFilter)
      const response = await apiClient.get(`/api/admin/departments?${params.toString()}`)
      if (response.success && response.data) {
        setDepartments(response.data as Department[])
      }
    } catch (error) {
      console.error("Error fetching departments:", error)
      toast.error("Failed to fetch departments")
    }
  }, [degreeFilter])

  const fetchResults = useCallback(async () => {
    
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (selectedFaculty && selectedFaculty !== "all") params.append("facultyId", selectedFaculty)
      if (selectedSemester && selectedSemester !== "all") params.append("semester", selectedSemester)
      if (selectedShift && selectedShift !== "all") params.append("shift", selectedShift)
      if (selectedDepartment && selectedDepartment !== "all") params.append("departmentId", selectedDepartment)
      
      const response = await apiClient.get(`/api/admin/results?${params.toString()}`)
      
      if (response.success && response.data) {
        const resultsData = response.data as StudentResult[]
        setResults(resultsData)
        
        // Extract unique students
        const uniqueStudents = Array.from(new Set(resultsData.map(r => r.studentCode)))
          .map(code => {
            const studentResult = resultsData.find(r => r.studentCode === code)
            return {
              studentCode: code,
              name: studentResult?.studentName || "Unknown",
              phone: undefined, // Will be fetched separately if needed
              faculty: studentResult?.faculty || selectedFaculty,
              department: studentResult?.department,
              shift: studentResult?.shift || selectedShift
            }
          })
        
        setStudents(uniqueStudents)
        
        // Fetch all results for each student to calculate cumulative GPA
        const gpaMap: Record<string, number> = {}
        await Promise.all(
          uniqueStudents.map(async (student) => {
            try {
              const studentResultsResponse = await apiClient.get<{ 
                results: Array<{ 
                  courses: Array<{ 
                    totalScore: number | null
                    credits: number 
                  }> 
                }>
                cumulativeGPA: number
              }>(
                `/api/students/${encodeURIComponent(student.studentCode)}/results`
              )
              if (studentResultsResponse.success && studentResultsResponse.data) {
                // Use cumulativeGPA from API
                gpaMap[student.studentCode] = studentResultsResponse.data.cumulativeGPA
              }
            } catch (error) {
              console.error(`Error fetching results for student ${student.studentCode}:`, error)
              gpaMap[student.studentCode] = 0
            }
          })
        )
        setStudentCumulativeGPA(gpaMap)
      }
    } catch (error) {
      console.error("Error fetching results:", error)
      toast.error("Failed to fetch results")
    } finally {
      setLoading(false)
    }
  }, [selectedFaculty, selectedSemester, selectedShift, selectedDepartment])

  // Fetch faculties on mount and when degree filter changes
  useEffect(() => {
    fetchFaculties()
    setSelectedFaculty("all")
    setDepartments([])
    setSelectedDepartment("all")
  }, [degreeFilter, fetchFaculties])

  // Fetch departments when faculty changes
  useEffect(() => {
    if (selectedFaculty && selectedFaculty !== "all") {
      fetchDepartments(selectedFaculty)
    } else {
      setDepartments([])
      setSelectedDepartment("all")
    }
  }, [selectedFaculty, fetchDepartments])

  // Fetch results when filters change
  useEffect(() => {
    if (selectedSemester) {
      fetchResults()
    } else {
      setResults([])
      setStudents([])
    }
  }, [selectedFaculty, selectedSemester, selectedShift, selectedDepartment, fetchResults])

  const handleRefresh = () => {
    fetchResults()
  }

  const handleExport = () => {
    // Export filtered results to CSV
    const csvContent = [
      ["Student Code", "Student Name", "Phone", "Faculty", "Department", "Shift", "Course Code", "Course Title", "Credits", "Score", "Grade", "GPA", "Semester", "Year"],
      ...filteredResults.flatMap(student => 
        student.courses.map(course => [
          student.studentCode,
          student.name,
          student.phone || "",
          student.faculty,
          student.department || "",
          student.shift,
          course.courseCode,
          course.courseTitle,
          course.courseCredits.toString(),
          course.totalScore.toString(),
          course.finalGrade,
          coursePoints(course.totalScore).toString(),
          course.semester.toString(),
          course.academicYear.toString()
        ])
      )
    ].map(row => row.join(",")).join("\n")
    
    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `results-${selectedFaculty}-sem${selectedSemester}-${new Date().toISOString().split('T')[0]}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }
  




  
  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-slate-900">Student Results Dashboard</h1>
        </div>

        {/* Degree Switches and Filters */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Button variant={degreeFilter === "ALL" ? "default" : "outline"} size="sm" onClick={() => setDegreeFilter("ALL")}>All</Button>
            <Button variant={degreeFilter === "BACHELOR" ? "default" : "outline"} size="sm" onClick={() => setDegreeFilter("BACHELOR")}>Bachelor</Button>
            <Button variant={degreeFilter === "MASTER" ? "default" : "outline"} size="sm" onClick={() => setDegreeFilter("MASTER")}>Master</Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Faculty</label>
              <Select value={selectedFaculty} onValueChange={setSelectedFaculty}>
                <SelectTrigger className="bg-white border-slate-300">
                  <SelectValue placeholder="All faculties" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All faculties</SelectItem>
                  {faculties.map((faculty) => (
                    <SelectItem key={faculty.id} value={faculty.id}>
                      {faculty.displayName || faculty.name || faculty.id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Statistics Cards */}
        {selectedFaculty && selectedSemester && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <Card className="bg-white shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Total Students</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">{statistics.totalStudents}</div>
              </CardContent>
            </Card>

            <Card className="bg-white shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Total Courses</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">{statistics.totalCourses}</div>
              </CardContent>
            </Card>

            <Card className="bg-white shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Average Score</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">{statistics.overallAverage}</div>
              </CardContent>
            </Card>

            <Card className="bg-white shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Grade Distribution</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1">
                  {Object.entries(statistics.gradeDistribution).slice(0, 5).map(([grade, count]) => (
                    <Badge key={grade} variant="secondary" className="text-xs">
                      {grade}: {count}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Filters and Controls */}
        <Card className="mb-6 bg-white shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-semibold">Filters & Search</CardTitle>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowFilters(!showFilters)}
                  className="flex items-center gap-2"
                >
                  {showFilters ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {showFilters ? "Hide" : "Show"} Filters
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRefresh}
                  disabled={loading}
                  className="flex items-center gap-2"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExport}
                  disabled={filteredResults.length === 0}
                  className="flex items-center gap-2"
                >
                  <Download className="h-4 w-4" />
                  Export
                </Button>
              </div>
            </div>
          </CardHeader>

          {showFilters && (
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Semester *</label>
                <Select value={selectedSemester} onValueChange={setSelectedSemester}>
                  <SelectTrigger className="bg-white border-slate-300">
                    <SelectValue placeholder="Select semester" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All semesters</SelectItem>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((sem) => (
                      <SelectItem key={sem} value={sem.toString()}>
                        Semester {sem}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Shift</label>
                  <Select value={selectedShift} onValueChange={setSelectedShift}>
                    <SelectTrigger className="bg-white border-slate-300">
                      <SelectValue placeholder="All shifts" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All shifts</SelectItem>
                      <SelectItem value="morning">Morning</SelectItem>
                      <SelectItem value="afternoon">Afternoon</SelectItem>
                      <SelectItem value="evening">Evening</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Department</label>
                  <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                    <SelectTrigger className="bg-white border-slate-300" disabled={!selectedFaculty}>
                      <SelectValue placeholder={selectedFaculty ? "Select department" : "Select faculty first"} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All departments</SelectItem>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.code}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Search</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      placeholder="Search by student code, name, or phone"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10 bg-white border-slate-300"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          )}
        </Card>

        {(selectedSemester === "all" ? groupedBySemester : [{ semester: parseInt(selectedSemester || "0"), students: filteredResults }]).map(section => (
          <Card key={section.semester} className="bg-white shadow-sm mb-6">
            <CardHeader>
              <CardTitle className="text-lg font-semibold">
                Student Results Semester {section.semester}
                {section.students.length > 0 && (
                  <span className="text-sm font-normal text-slate-600 ml-2">
                    ({section.students.length} students, {section.students.reduce((sum, s) => sum + s.courses.length, 0)} courses)
                  </span>
                )}
              </CardTitle>
              <div className="mt-2">
                <Button variant="outline" size="sm" onClick={() => setExpandedSemesters(prev => ({ ...prev, [section.semester]: !prev[section.semester] }))}>
                  {expandedSemesters[section.semester] ? "Collapse" : "Expand"}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-12">
                  <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
                  <p className="text-slate-500">Loading results...</p>
                </div>
              ) : section.students.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <Search className="h-12 w-12 mx-auto mb-4 text-slate-300" />
                  <p className="text-lg">No results found for the selected filters</p>
                </div>
              ) : (
                <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 sticky top-0 z-10">
                        <th className="text-left p-3 font-semibold text-slate-700">Student Code</th>
                        <th className="text-left p-3 font-semibold text-slate-700">Student Name</th>
                        <th className="text-left p-3 font-semibold text-slate-700">Course 1</th>
                        <th className="text-left p-3 font-semibold text-slate-700">Course 2</th>
                        <th className="text-left p-3 font-semibold text-slate-700">Course 3</th>
                        <th className="text-left p-3 font-semibold text-slate-700">Course 4</th>
                        <th className="text-left p-3 font-semibold text-slate-700">Course 5</th>
                        <th className="text-left p-3 font-semibold text-slate-700">Final GPA</th>
                      </tr>
                    </thead>
                    <tbody>
                      {section.students.map((student) => {
                        const coursesForSem = student.courses.filter(c => c.semester === section.semester)
                        // Use cumulative GPA from all results, not just this semester
                        const cumulativeGPA = studentCumulativeGPA[student.studentCode] ?? 0
                        const finalGPA = cumulativeGPA.toFixed(2)
                        return (
                          <tr key={`${student.studentCode}-${section.semester}`} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="p-3 font-medium text-slate-900">{student.studentCode}</td>
                            <td className="p-3 text-slate-700">{student.name}</td>
                            {Array.from({ length: 5 }, (_, i) => {
                              const course = coursesForSem[i]
                              if (!course) {
                                return (
                                  <td key={i} className="p-3 text-center text-slate-400">-</td>
                                )
                              }
                              const pts = coursePoints(course.totalScore)
                              return (
                                <td key={i} className="p-3">
                                  <div className="text-xs font-medium text-slate-700">{course.courseCode}</div>
                                  <div className="text-xs grid grid-cols-3 gap-2 mt-1">
                                    <div className="text-slate-700">{course.totalScore}</div>
                                    <div className="text-slate-700">{course.finalGrade}</div>
                                    <div className="text-slate-700">{pts.toFixed(1)}</div>
                                  </div>
                                </td>
                              )
                            })}
                            <td className="p-3 font-semibold text-slate-900">{finalGPA}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                {expandedSemesters[section.semester] && (
                  <div className="mt-6 space-y-6">
                    {Array.from(new Set(section.students.map(s => s.faculty))).map((fac) => {
                      const studentsForFaculty = section.students.filter(s => s.faculty === fac)
                      const pageKey = `${section.semester}-${fac}`
                      const page = facultyPage[pageKey] || 1
                      const pageSize = 20
                      const visibleStudents = studentsForFaculty.slice(0, page * pageSize)
                      return (
                        <div key={fac} className="border rounded-lg">
                          <div className="px-3 py-2 bg-slate-50 border-b">
                            <div className="flex items-center justify-between">
                              <div className="font-semibold text-slate-800">{fac}</div>
                              {visibleStudents.length < studentsForFaculty.length && (
                                <Button variant="outline" size="sm" onClick={() => setFacultyPage(prev => ({ ...prev, [pageKey]: (prev[pageKey] || 1) + 1 }))}>Load more</Button>
                              )}
                            </div>
                          </div>
                          <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-slate-200 bg-slate-50 sticky top-0 z-10">
                                <th className="text-left p-3 font-semibold text-slate-700">Student Code</th>
                                <th className="text-left p-3 font-semibold text-slate-700">Student Name</th>
                                <th className="text-left p-3 font-semibold text-slate-700">Course 1</th>
                                <th className="text-left p-3 font-semibold text-slate-700">Course 2</th>
                                <th className="text-left p-3 font-semibold text-slate-700">Course 3</th>
                                <th className="text-left p-3 font-semibold text-slate-700">Course 4</th>
                                <th className="text-left p-3 font-semibold text-slate-700">Course 5</th>
                                <th className="text-left p-3 font-semibold text-slate-700">Final GPA</th>
                              </tr>
                            </thead>
                            <tbody>
                              {visibleStudents.map((student) => {
                                const coursesForSem = student.courses.filter(c => c.semester === section.semester)
                                // Use cumulative GPA from all results, not just this semester
                                const cumulativeGPA = studentCumulativeGPA[student.studentCode] ?? 0
                                const finalGPA = cumulativeGPA.toFixed(2)
                                return (
                                  <tr key={`${student.studentCode}-${section.semester}`} className="border-b border-slate-100 hover:bg-slate-50">
                                    <td className="p-3 font-medium text-slate-900">{student.studentCode}</td>
                                    <td className="p-3 text-slate-700">{student.name}</td>
                                    {Array.from({ length: 5 }, (_, i) => {
                                      const course = coursesForSem[i]
                                      if (!course) {
                                        return (
                                          <td key={i} className="p-3 text-center text-slate-400">-</td>
                                        )
                                      }
                                      const pts = coursePoints(course.totalScore)
                                      return (
                                        <td key={i} className="p-3">
                                          <div className="text-xs font-medium text-slate-700">{course.courseCode}</div>
                                          <div className="text-xs grid grid-cols-3 gap-2 mt-1">
                                            <div className="text-slate-700">{course.totalScore}</div>
                                            <div className="text-slate-700">{course.finalGrade}</div>
                                            <div className="text-slate-700">{pts.toFixed(1)}</div>
                                          </div>
                                        </td>
                                      )
                                    })}
                                    <td className="p-3 font-semibold text-slate-900">{finalGPA}</td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </AdminLayout>
  )
}

export default function AdminResultsDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={["ADMIN"]}>
      <AdminResultsDashboard />
    </ProtectedRoute>
  )
}
