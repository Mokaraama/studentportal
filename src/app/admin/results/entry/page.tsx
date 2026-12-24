"use client"

import type React from "react"
import { useState, useEffect, useRef, useCallback } from "react"

import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CheckCircle, Upload, Plus, X, Loader2, Download, FileSpreadsheet } from "lucide-react"
import { getAuthData } from "@/lib/auth/client"
import { ProtectedRoute } from "@/components/protected-route"
import { useAppSelector } from "@/redux/hooks"
import apiClient from "@/lib/api/client"
import { AdminLayout } from "@/components/admin-layout"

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

interface Result {
  id: string
  studentCode: string
  courseCode: string
  score: number
  grade: string
  semester: number
  academicYear: string
}

interface UploadFailure {
  row: number
  error: string
  studentCode?: string
  courseCode?: string
}

interface ApiFailure {
  row: number
  error?: string
  reason?: string
  studentCode?: string
  courseCode?: string
}

interface ApiResponse {
  success: boolean
  message?: string
  processed?: number
  errors?: string[]
  data?: unknown
  error?: string | { message?: string }
}

interface ApiError {
  response?: {
    status?: number
    data?: {
      message?: string
      error?: string
    }
  }
  message?: string
}

function AdminResultsContent() {
  const {} = useAppSelector((state) => state.auth)
  const [activeTab, setActiveTab] = useState<"manual" | "bulk">("manual")
  const [degreeType, setDegreeType] = useState<"BACHELOR" | "MASTER" | "">("")

  // Manual entry states
  const [studentCode, setStudentCode] = useState("")
  const [semester, setSemester] = useState("")
  const [faculty, setFaculty] = useState("")
  const [department, setDepartment] = useState("")
  const [shift, setShift] = useState("")
  const [availableShifts, setAvailableShifts] = useState<{id: string, name: string}[]>([])
  const [loadingShifts, setLoadingShifts] = useState(false)

  // Bulk upload states
  const [showBulkForm, setShowBulkForm] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [bulkFaculty, setBulkFaculty] = useState("")
  const [bulkDepartment, setBulkDepartment] = useState("")
  const [bulkSemester, setBulkSemester] = useState("")
  const [bulkShift, setBulkShift] = useState("")
  const [uploadMode, setUploadMode] = useState<"insert" | "upsert">("insert")
  const [bulkUploading, setBulkUploading] = useState(false)
  
  // Course inputs for manual entry (single student)
  const [manualCourseInputs, setManualCourseInputs] = useState<Array<{courseCode: string, score: string}>>([])

  // Data states
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [results, setResults] = useState<Result[]>([])
  const [loadingFaculties, setLoadingFaculties] = useState(false)
  const [loadingDepartments, setLoadingDepartments] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [loadingResults, setLoadingResults] = useState(false)
  
  // Upload results tracking
  const [uploadResults, setUploadResults] = useState<{
    total: number
    successes: number
    created: number
    updated: number
    failures: number
  } | null>(null)
  const [uploadFailures, setUploadFailures] = useState<UploadFailure[]>([])

  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Show department and shift fields based on degree type and semester for manual entry
  const isBachelor = degreeType === "BACHELOR"
  const isMaster = degreeType === "MASTER"
  const showManualDepartment = Boolean(
    (isBachelor && semester && parseInt(semester) >= 8 && parseInt(semester) <= 9) ||
    (isMaster && semester)
  )
  const showManualShift = Boolean(
    (isBachelor && semester && parseInt(semester) >= 1 && parseInt(semester) <= 7) ||
    (isMaster && semester)
  )
  
  // Show department and shift fields based on degree type and semester for bulk upload
  const showBulkDepartment = Boolean(
    (isBachelor && bulkSemester && parseInt(bulkSemester) >= 8 && parseInt(bulkSemester) <= 9) ||
    (isMaster && bulkSemester)
  )

  // Fetch shifts when faculty and semester are selected
  useEffect(() => {
    const fetchShifts = async () => {
      if (faculty && showManualShift) {
        setLoadingShifts(true)
        try {
          const response = await apiClient.get<{ id: string; name: string }[]>(`/api/admin/shifts?faculty=${faculty}&semester=${semester}`)
          if (response.success && Array.isArray(response.data)) {
            setAvailableShifts(response.data)
            // If there's only one shift, select it automatically
            if (response.data.length === 1) {
              setShift(response.data[0].id)
            }
          } else {
            // Quietly handle shift load issues without disruptive toasts
            console.warn('Failed to load shifts')
          }
        } catch (error) {
          console.error('Error fetching shifts:', error)
          // Suppress toast to avoid noisy errors during filter changes
        } finally {
          setLoadingShifts(false)
        }
      } else {
        setAvailableShifts([])
        setShift("")
      }
    }

    fetchShifts()
  }, [faculty, semester, showManualShift])
  
  // Define callback functions before useEffect hooks
  const fetchResults = useCallback(async () => {
    if (!faculty || !semester) {
      setResults([])
      return
    }

    setLoadingResults(true)
    try {
      const params = new URLSearchParams()
      if (faculty) params.append("facultyId", faculty)
      if (department) params.append("departmentId", department)
      if (semester) params.append("semester", semester)
      if (shift) params.append("shift", shift)

      console.log("Fetching results with params:", params.toString())

      const response = await apiClient.get(`/api/admin/results?${params.toString()}`)
      
      if (response.success && response.data) {
        const resultsData = response.data as Result[]
        if (Array.isArray(resultsData)) {
          setResults(resultsData)
          console.log(`Fetched ${resultsData.length} results`)
        } else {
          console.error("Invalid response format:", response.data)
          setResults([])
        }
      } else {
        console.error("Failed to fetch results:", response)
        
        // Handle different error formats - FIXED: Use response.error directly
        let errorMessage = "Failed to fetch results"
        
        if (typeof response.error === 'string') {
          errorMessage = response.error
        } else if (response.error && typeof response.error === 'object') {
          errorMessage = (response.error as { message?: string }).message || "Failed to fetch results"
        }
        // Removed response.message check since it doesn't exist on ApiResponse
        // Suppress toast to avoid noisy errors during filter changes
        console.warn(errorMessage)
        setResults([])
      }
    } catch (error: unknown) {
      console.error("Error fetching results:", error)
      
      // More specific error handling
      let errorMessage = "Error fetching results from server"
      
      if (error && typeof error === 'object' && 'response' in error) {
        const errorWithResponse = error as { response?: { status?: number } }
        if (errorWithResponse.response?.status === 500) {
          errorMessage = "Server error: Please try again later or contact support"
        } else if (errorWithResponse.response?.status === 404) {
          errorMessage = "No results found for the selected filters"
        }
      }
      
      if (error && typeof error === 'object' && 'message' in error) {
        const errorWithMessage = error as { message: string }
        if (errorWithMessage.message?.includes("Network Error")) {
          errorMessage = "Network error: Please check your connection"
        } else if (errorWithMessage.message) {
          errorMessage = errorWithMessage.message
        }
      }
      
      // Suppress toast to avoid noisy errors during filter changes
      console.warn(errorMessage)
      setResults([])
    } finally {
      setLoadingResults(false)
    }
  }, [faculty, department, semester, shift])

  const fetchDepartments = useCallback(async (facultyCode: string) => {
    setLoadingDepartments(true)
    try {
      const params = new URLSearchParams()
      params.append("facultyId", facultyCode)
      if (degreeType) params.append("degree", degreeType)
      const response = await apiClient.get(`/api/admin/departments?${params.toString()}`)
      if (response.success && response.data) {
        const departmentsData = response.data as Department[]
        if (Array.isArray(departmentsData)) {
          setDepartments(departmentsData)
        } else {
          toast.error("Invalid response format")
        }
      } else {
        toast.error("Failed to fetch departments")
      }
    } catch (error: unknown) {
      console.error("Error fetching departments:", error)
      toast.error("Error fetching departments")
    } finally {
      setLoadingDepartments(false)
    }
  }, [degreeType])

  // Fetch faculties when degree type changes
  useEffect(() => {
    setFaculty("")
    setSemester("")
    setDepartment("")
    setShift("")
    setBulkFaculty("")
    setBulkSemester("")
    setBulkDepartment("")
    setBulkShift("")
    if (degreeType) {
      fetchFaculties(degreeType)
    } else {
      setFaculties([])
    }
  }, [degreeType])

  // Fetch departments when faculty changes for manual entry
  useEffect(() => {
    if (faculty && showManualDepartment) {
      fetchDepartments(faculty)
    } else {
      setDepartments([])
      setDepartment("")
    }
  }, [faculty, showManualDepartment, fetchDepartments])

  // Fetch departments for bulk upload when required by semester
  useEffect(() => {
    if (bulkFaculty && showBulkDepartment) {
      fetchDepartments(bulkFaculty)
    } else {
      setBulkDepartment("")
    }
  }, [bulkFaculty, showBulkDepartment, fetchDepartments])

  // Fetch results when filters change - with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      if (faculty && semester) {
        fetchResults()
      } else {
        setResults([])
      }
    }, 500)

    return () => clearTimeout(timer)
  }, [faculty, department, semester, shift, fetchResults])

  // Initialize course inputs when semester changes for manual entry
  useEffect(() => {
    if (semester) {
      const semesterNum = parseInt(semester)
      const requiredCourses = degreeType === "BACHELOR"
        ? (semesterNum >= 8 && semesterNum <= 9 ? 3 : 5)
        : 5
      setManualCourseInputs(Array(requiredCourses).fill(null).map(() => ({ courseCode: "", score: "" })))
    } else {
      setManualCourseInputs([])
    }
  }, [semester, degreeType])

  const fetchFaculties = async (deg?: "BACHELOR" | "MASTER") => {
    setLoadingFaculties(true)
    try {
      const response = await apiClient.get(`/api/admin/faculties${deg ? `?degree=${deg}` : ""}`)
      if (response.success && response.data) {
        const facultiesData = response.data as Faculty[]
        if (Array.isArray(facultiesData)) {
          setFaculties(facultiesData)
        } else {
          toast.error("Invalid response format")
        }
      } else {
        toast.error("Failed to fetch faculties")
      }
    } catch (error: unknown) {
      console.error("Error fetching faculties:", error)
      toast.error("Error fetching faculties")
    } finally {
      setLoadingFaculties(false)
    }
  }

  

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!degreeType) {
      toast.error("Please select degree type")
      return
    }

    if (!faculty) {
      toast.error("Please select faculty")
      return
    }

    if (!semester) {
      toast.error("Please select semester")
      return
    }

    const semesterNum = parseInt(semester)
    
    // Master rules: semesters 1-5, require both shift and department
    if (degreeType === "MASTER") {
      if (!(semesterNum >= 1 && semesterNum <= 5)) {
        toast.error("Master degree has semesters 1 to 5")
        return
      }
      if (!shift) {
        toast.error("Please select a shift")
        return
      }
      if (!department) {
        toast.error("Please select a department")
        return
      }
    }

    // Bachelor rules
    if (degreeType === "BACHELOR") {
      // For semesters 1-7: Shift is required, Department should NOT be provided
      if (semesterNum >= 1 && semesterNum <= 7) {
        if (!shift) {
          toast.error("Please select a shift")
          return
        }
        if (department) {
          setDepartment("")
        }
      }

      // For semesters 8-9: Department is required, Shift should NOT be provided
      if (semesterNum >= 8 && semesterNum <= 9) {
        if (!department) {
          toast.error("Please select a department")
          return
        }
        if (shift) {
          setShift("")
        }
      }
    }

    if (!studentCode.trim()) {
      toast.error("Please enter student code")
      return
    }

    const minCourses = degreeType === "BACHELOR" ? (semesterNum >= 8 && semesterNum <= 9 ? 3 : 5) : 5
    const validCourses = manualCourseInputs.filter(input => input.courseCode.trim() && input.score.trim())
    
    if (validCourses.length < minCourses) {
      toast.error(`Semester ${semesterNum} requires exactly ${minCourses} courses. You have entered ${validCourses.length} courses.`)
      return
    }

    for (const course of validCourses) {
      const score = parseFloat(course.score)
      if (isNaN(score) || score < 0 || score > 100) {
        toast.error(`Invalid score for course ${course.courseCode}. Score must be between 0 and 100.`)
        return
      }
    }

    try {
      const resultsData = validCourses.map(input => {
        const result: {
          studentCode: string
          courseCode: string
          score: number
          semester: number
          facultyId: string
          departmentId?: string
          shift?: string
        } = {
          studentCode: studentCode.trim().toUpperCase(),
          courseCode: input.courseCode.trim().toUpperCase(),
          score: parseFloat(input.score),
          semester: semesterNum,
          facultyId: faculty
        }
        
        // Department and shift according to degree
        if (degreeType === "MASTER" || (semesterNum >= 8 && semesterNum <= 9)) {
          result.departmentId = department
        }
        if (degreeType === "MASTER" || (semesterNum >= 1 && semesterNum <= 7)) {
          result.shift = shift
        }

        return result
      })

      const payload = {
        results: resultsData
      }

      const response = await apiClient.post("/api/admin/results/manual", payload) as ApiResponse

      if (response.success && response.data) {
        toast.success("Results submitted successfully")
        setSuccessMessage(`${validCourses.length} results for ${studentCode} have been submitted successfully`)
        // Clear any prior analysis UI on success
        setUploadFailures([])
        // If any prior bulk summary exists, clear it to avoid red tiles
        // (manual submit success should not show bulk analysis)
        setUploadResults(null)
        setStudentCode("")
        setManualCourseInputs(manualCourseInputs.map(() => ({ courseCode: "", score: "" })))
        fetchResults()
        setTimeout(() => setSuccessMessage(null), 5000)
      } else {
        toast.error(response.message || "Failed to submit results")
      }
    } catch (error: unknown) {
      console.error("Error submitting results:", error)
      const errorWithResponse = error as ApiError
      
      if (errorWithResponse.response?.data) {
        const apiError = errorWithResponse.response.data
        
        if (apiError.error) {
          toast.error(apiError.error)
        } else if (apiError.message) {
          toast.error(apiError.message)
        } else {
          toast.error("Failed to submit results")
        }
      } else if (errorWithResponse.response?.status === 409) {
        toast.error("Some results already exist. Use bulk upload to update existing results.")
      } else {
        toast.error("Error submitting results")
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleBulkUpload = async () => {
    console.log("=== BULK UPLOAD DEBUG ===")
    console.log("selectedFile:", selectedFile)
    console.log("bulkFaculty:", bulkFaculty)
    console.log("bulkDepartment:", bulkDepartment)
    console.log("bulkShift:", bulkShift)
    console.log("bulkSemester:", bulkSemester)

    // Enhanced validation for bulk upload
    if (!degreeType) {
      toast.error("Please select degree type")
      return
    }

    if (!bulkFaculty) {
      toast.error("Please select faculty")
      return
    }

    if (!bulkSemester) {
      toast.error("Please select semester")
      return
    }

    // Validate degree-specific and semester-specific requirements
    const semesterNum = parseInt(bulkSemester)
    
    if (degreeType === "MASTER") {
      if (!(semesterNum >= 1 && semesterNum <= 5)) {
        toast.error("Master degree has semesters 1 to 5")
        return
      }
      if (!bulkShift) {
        toast.error("Shift is required for Master semesters")
        return
      }
      if (!bulkDepartment) {
        toast.error("Department is required for Master semesters")
        return
      }
    } else {
      // Bachelor logic remains unchanged
      if (semesterNum >= 1 && semesterNum <= 7) {
        if (!bulkShift) {
          toast.error("Shift is required for semesters 1-7")
          return
        }
        if (bulkDepartment) {
          toast.error("Department should not be provided for semesters 1-7")
          return
        }
      }

      if (semesterNum >= 8 && semesterNum <= 9) {
        if (!bulkDepartment) {
          toast.error("Department is required for semesters 8-9")
          return
        }
        if (bulkShift) {
          toast.error("Shift should not be provided for semesters 8-9")
          return
        }
      }
    }

    // Require Excel file for bulk upload
    if (!selectedFile) {
      toast.error("Please choose an Excel file to upload")
      return
    }

    // Validate file type
    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'application/octet-stream'
    ]
    
    const fileExtension = selectedFile.name.split('.').pop()?.toLowerCase()
    const isValidType = validTypes.includes(selectedFile.type) || 
                       fileExtension === 'xlsx' || 
                       fileExtension === 'xls'
    
    if (!isValidType) {
      toast.error("Please upload a valid Excel file (.xlsx or .xls)")
      return
    }

    // Validate file size (e.g., 10MB max)
    if (selectedFile.size > 10 * 1024 * 1024) {
      toast.error("File size too large. Please upload a file smaller than 10MB")
      return
    }

    if (selectedFile.size === 0) {
      toast.error("File is empty")
      return
    }

    setBulkUploading(true)

    try {
      // Create FormData
      const formData = new FormData()
      formData.append("file", selectedFile)
      formData.append("facultyId", bulkFaculty)
      formData.append("semester", bulkSemester)
      formData.append("uploadMode", uploadMode)

      // Append department/shift based on degree type rules
      if (degreeType === "MASTER") {
        if (bulkDepartment) formData.append("departmentId", bulkDepartment)
        if (bulkShift) formData.append("shift", bulkShift)
      } else {
        if (semesterNum >= 8 && semesterNum <= 9 && bulkDepartment) {
          formData.append("departmentId", bulkDepartment)
        }
        if (semesterNum >= 1 && semesterNum <= 7 && bulkShift) {
          formData.append("shift", bulkShift)
        }
      }

      // Get auth token
      const authData = getAuthData()
      if (!authData.token) {
        toast.error("Authentication token not found. Please log in again.")
        return
      }

      console.log("Sending request to /api/admin/results/bulk")

      // Use fetch directly
      const response = await fetch("/api/admin/results/bulk", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${authData.token}`,
        },
        body: formData,
      })

      console.log("Bulk upload response status:", response.status)

      let responseData
      try {
        responseData = await response.json()
        console.log("Bulk upload response data:", responseData)
      } catch (jsonError) {
        console.error("Failed to parse JSON response:", jsonError)
        const textResponse = await response.text()
        console.error("Raw response:", textResponse)
        toast.error("Invalid response from server")
        return
      }

      if (response.ok && responseData.success) {
        const apiResponse = responseData
        console.log("Response data:", apiResponse)
        
        const processedCount = apiResponse.summary?.successes || apiResponse.summary?.processed || 0
        toast.success(`Upload completed successfully. ${processedCount} results processed.`)
        setSuccessMessage(`Upload completed. ${processedCount} results processed successfully`)
        
        // Store detailed results
        const summary = apiResponse.summary
        if (summary && typeof summary === 'object') {
          // Only show analysis UI when there are actual failures
          if (summary.failures && summary.failures > 0) {
            setUploadResults(summary)
          } else {
            setUploadResults(null)
          }
        }
        if (apiResponse.failures && Array.isArray(apiResponse.failures)) {
          const mappedFailures = apiResponse.failures.map((failure: ApiFailure) => ({
            row: failure.row,
            error: failure.error || failure.reason || "Unknown error",
            studentCode: failure.studentCode,
            courseCode: failure.courseCode
          }))
          // Only keep failures list when there are any
          setUploadFailures(mappedFailures.length > 0 ? mappedFailures : [])
        }

        // Reset form
        setSelectedFile(null)
        setShowBulkForm(false)
        fetchResults()
        setTimeout(() => setSuccessMessage(null), 5000)
      } else {
        const errorMessage = responseData.error || responseData.message || "Upload failed"
        toast.error(errorMessage)
        
        // Store detailed results even on failure
        if (responseData.summary) {
          setUploadResults(responseData.summary)
        }
        if (responseData.failures && Array.isArray(responseData.failures)) {
          const mappedFailures = responseData.failures.map((failure: ApiFailure) => ({
            row: failure.row,
            error: failure.error || failure.reason || "Unknown error",
            studentCode: failure.studentCode,
            courseCode: failure.courseCode
          }))
          setUploadFailures(mappedFailures)
        }
      }
    } catch (error: unknown) {
      console.error("Error in bulk upload:", error)
      
      if (error instanceof Error) {
        toast.error(`Upload failed: ${error.message}`)
      } else {
        toast.error("Upload failed. Please check your data and try again.")
      }
    } finally {
      setBulkUploading(false)
    }
  }

  return (
    <AdminLayout>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-900 mb-2">Results Management</h1>
            <p className="text-slate-600">Submit and manage student results</p>
          </div>

          {successMessage && (
            <div className="mb-6 bg-green-300 border border-green-200 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <span className="text-green-800 font-medium">{successMessage}</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSuccessMessage(null)}
                  className="text-green-600 hover:text-green-800"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          <div className="mb-6">
            <div className="flex space-x-1 bg-slate-100 p-1 rounded-lg w-fit">
              <button
                onClick={() => setActiveTab("manual")}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === "manual" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Manual Entry
              </button>
              <button
                onClick={() => setActiveTab("bulk")}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === "bulk" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Bulk Upload
              </button>
            </div>
          </div>

          {/* Manual Entry Tab */}
          {activeTab === "manual" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Entry Form */}
              <div className="lg:col-span-2">
                <Card className="border-slate-200 shadow-sm">
                  <CardHeader>
                    <CardTitle>Submit Result</CardTitle>
                    <CardDescription>Enter student result details</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-6">
                      {/* Degree Type Selection */}
                      <div className="space-y-2">
                        <Label htmlFor="degree">Degree Type *</Label>
                        <Select value={degreeType} onValueChange={(v) => setDegreeType(v as "BACHELOR" | "MASTER")}>
                          <SelectTrigger id="degree" className="bg-white border-slate-300">
                            <SelectValue placeholder="Select degree type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="BACHELOR">Bachelor</SelectItem>
                            <SelectItem value="MASTER">Master</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Faculty Selection */}
                      <div className="space-y-2">
                        <Label htmlFor="faculty">Faculty *</Label>
                        <Select value={faculty} onValueChange={setFaculty} disabled={!degreeType}>
                          <SelectTrigger id="faculty" className="bg-white border-slate-300">
                            <SelectValue placeholder="Select faculty" />
                          </SelectTrigger>
                          <SelectContent>
                            {loadingFaculties ? (
                              <SelectItem value="loading" disabled>
                                Loading faculties...
                              </SelectItem>
                            ) : faculties.length > 0 ? (
                              faculties.map((f) => (
                                <SelectItem key={f.id} value={f.id}>
                                  {f.displayName || f.name || f.id}
                                </SelectItem>
                              ))
                            ) : (
                              <SelectItem value="no-faculties" disabled>
                                No faculties found
                              </SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Semester Selection */}
                      <div className="space-y-2">
                        <Label htmlFor="semester">Semester *</Label>
                        <Select value={semester} onValueChange={setSemester} disabled={!degreeType}>
                          <SelectTrigger id="semester" className="bg-white border-slate-300">
                            <SelectValue placeholder="Select semester" />
                          </SelectTrigger>
                          <SelectContent>
                            {(degreeType === "MASTER" ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 7, 8, 9]).map((s) => (
                              <SelectItem key={s} value={s.toString()}>
                                Semester {s}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Shift Selection - Bachelor's 1-7; Master's always */}
                      {showManualShift && (
                        <div className="space-y-2">
                          <Label htmlFor="shift">Shift *</Label>
                          <Select 
                            value={shift} 
                            onValueChange={setShift}
                            disabled={loadingShifts}
                          >
                            <SelectTrigger id="shift" className="bg-white border-slate-300">
                              {loadingShifts ? (
                                <span className="flex items-center">
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  Loading shifts...
                                </span>
                              ) : (
                                <SelectValue placeholder="Select shift" />
                              )}
                            </SelectTrigger>
                            <SelectContent>
                              {availableShifts.length > 0 ? (
                                availableShifts.map((s) => (
                                  <SelectItem key={s.id} value={s.id}>
                                    {s.name}
                                  </SelectItem>
                                ))
                              ) : (
                                <SelectItem value="no-shifts" disabled>
                                  No shifts available
                                </SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      {/* Department Selection - Bachelor's 8-9; Master's always */}
                      {showManualDepartment && (
                        <div className="space-y-2">
                          <Label htmlFor="department">Department *</Label>
                          <Select value={department} onValueChange={setDepartment}>
                            <SelectTrigger id="department" className="bg-white border-slate-300">
                              <SelectValue placeholder="Select department" />
                            </SelectTrigger>
                            <SelectContent>
                              {loadingDepartments ? (
                                <SelectItem value="loading" disabled>
                                  Loading departments...
                                </SelectItem>
                              ) : departments.length > 0 ? (
                                departments.map((d) => (
                                  <SelectItem key={d.id} value={d.id}>
                                    {d.name}
                                  </SelectItem>
                                ))
                              ) : (
                                <SelectItem value="no-departments" disabled>
                                  No departments found
                                </SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      {/* Student Code */}
                      <div className="space-y-2">
                        <Label htmlFor="studentCode">Student Code *</Label>
                        <Input
                          id="studentCode"
                          value={studentCode}
                          onChange={(e) => setStudentCode(e.target.value)}
                          placeholder="e.g., FCIT/25/M001"
                          className="bg-white border-slate-300"
                          required
                        />
                      </div>

                      {/* Course Results Section */}
                      {semester && (
                        <div className="space-y-4 p-4 bg-slate-50 rounded-lg border">
                          <div className="flex items-center justify-between">
                            <Label className="text-sm font-semibold">Course Results</Label>
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const semesterNum = parseInt(semester)
                                  const maxCourses = semesterNum >= 8 && semesterNum <= 9 ? 3 : 5
                                  if (manualCourseInputs.length < maxCourses) {
                                    setManualCourseInputs([...manualCourseInputs, { courseCode: "", score: "" }])
                                  }
                                }}
                                disabled={manualCourseInputs.length >= (parseInt(semester) >= 8 && parseInt(semester) <= 9 ? 3 : 5)}
                              >
                                <Plus className="h-3 w-3 mr-1" />
                                Add Course
                              </Button>
                            </div>
                          </div>
                          
                          <div className="space-y-3">
                            {manualCourseInputs.map((input, index) => (
                              <div key={index} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                                <div className="space-y-2">
                                  <Label className="text-xs">Course Code *</Label>
                                  <Input
                                    value={input.courseCode}
                                    onChange={(e) => {
                                      const newInputs = [...manualCourseInputs]
                                      newInputs[index].courseCode = e.target.value
                                      setManualCourseInputs(newInputs)
                                    }}
                                    placeholder="e.g., CS101"
                                    className="bg-white border-slate-300"
                                    required
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label className="text-xs">Score *</Label>
                                  <Input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.1"
                                    value={input.score}
                                    onChange={(e) => {
                                      const newInputs = [...manualCourseInputs]
                                      newInputs[index].score = e.target.value
                                      setManualCourseInputs(newInputs)
                                    }}
                                    placeholder="0-100"
                                    className="bg-white border-slate-300"
                                    required
                                  />
                                </div>
                                <div className="flex gap-2">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      const semesterNum = parseInt(semester)
                                      const minCourses = semesterNum >= 8 && semesterNum <= 9 ? 3 : 5
                                      if (manualCourseInputs.length > minCourses) {
                                        const newInputs = manualCourseInputs.filter((_, i) => i !== index)
                                        setManualCourseInputs(newInputs)
                                      }
                                    }}
                                    disabled={manualCourseInputs.length <= (parseInt(semester) >= 8 && parseInt(semester) <= 9 ? 3 : 5)}
                                  >
                                    <X className="h-3 w-3" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                          
                          <div className="text-xs text-slate-500 bg-blue-50 p-3 rounded-lg border border-blue-200">
                            <div className="font-semibold text-blue-800 mb-1">Course Requirements:</div>
                            {degreeType === "MASTER"
                              ? "Master: Exactly 5 courses required"
                              : (parseInt(semester) >= 8 && parseInt(semester) <= 9 
                                  ? "Semesters 8-9: Exactly 3 courses required" 
                                  : "Semesters 1-7: Exactly 5 courses required")}
                            <br />
                            <span className="text-blue-600">
                              Current: {manualCourseInputs.filter(input => input.courseCode.trim() && input.score.trim()).length} valid courses
                            </span>
                          </div>
                        </div>
                      )}

                      <Button
                        type="submit"
                        className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-semibold py-3 rounded-xl shadow-lg hover:shadow-xl transition-all"
                        disabled={submitting}
                      >
                        {submitting ? (
                          <div className="flex items-center gap-2">
                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                            Submitting...
                          </div>
                        ) : (
                          "Submit Result"
                        )}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </div>

              {/* Current Results */}
              <div>
                <Card className="border-slate-200 shadow-sm">
                  <CardHeader>
                    <CardTitle>Current Results</CardTitle>
                    <CardDescription>
                      {loadingResults ? "Loading results..." : `Results for selected filters (${results.length})`}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {loadingResults ? (
                      <div className="text-center py-8">
                        <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
                        <p className="text-slate-500">Loading results...</p>
                      </div>
                    ) : results.length > 0 ? (
                      <div className="space-y-3 max-h-96 overflow-y-auto">
                        {results.map((result) => (
                          <div key={result.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                            <div>
                              <div className="font-medium text-slate-900">{result.studentCode}</div>
                              <div className="text-sm text-slate-600">{result.courseCode}</div>
                            </div>
                            <div className="text-right">
                              <div className="font-semibold text-slate-900">{result.score}</div>
                              <div className="text-sm text-slate-600">{result.grade}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-8 text-slate-500">
                        {faculty && semester ? "No results found for selected filters" : "Select faculty and semester to view results"}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* Bulk Upload Tab */}
          {activeTab === "bulk" && (
            <>
              <Card className="border-slate-200 shadow-sm">
                <CardHeader>
                  <CardTitle>Bulk Result Upload</CardTitle>
                  <CardDescription>Upload results from Excel file</CardDescription>
                </CardHeader>

                {showBulkForm ? (
                  <CardContent className="p-6 space-y-6">
                    {successMessage && (
                      <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <CheckCircle className="h-5 w-5 text-green-600" />
                            <span className="text-green-800 font-medium">{successMessage}</span>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSuccessMessage(null)}
                            className="text-green-600 hover:text-green-800"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-4">
                      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                        <Button
                          type="button"
                          variant="outline"
                          className="bg-white border-slate-300 hover:bg-slate-50"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload className="h-4 w-4 mr-2" />
                          Choose Excel File
                        </Button>
                        <input
                          type="file"
                          accept=".xlsx,.xls"
                          ref={fileInputRef}
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (file) setSelectedFile(file)
                          }}
                          className="hidden"
                        />
                        {selectedFile && (
                          <div className="text-sm text-green-600 font-medium flex items-center gap-2">
                            <CheckCircle className="h-4 w-4" />
                            {selectedFile.name}
                          </div>
                        )}
                      </div>

                      <div className="space-y-4 p-4 bg-green-50 rounded-lg border border-green-200">
                        <div className="flex items-center gap-2">
                          <FileSpreadsheet className="h-5 w-5 text-green-600" />
                          <Label className="text-sm font-semibold text-green-800">Excel Upload</Label>
                        </div>
                        
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="space-y-2">
                              <Label className="text-xs text-green-700">Upload Mode *</Label>
                              <Select value={uploadMode} onValueChange={(value) => setUploadMode(value as "insert" | "upsert")}>
                                <SelectTrigger className="bg-white border-green-300">
                                  <SelectValue placeholder="Select upload mode" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="insert">Insert Only</SelectItem>
                                  <SelectItem value="upsert">Insert & Update</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            
                            <div className="space-y-2">
                              <Label className="text-xs text-green-700">Excel File *</Label>
                              <div className="flex gap-2">
                                <Input
                                  type="file"
                                  accept=".xlsx,.xls"
                                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                                  className="bg-white border-green-300"
                                  disabled={bulkUploading}
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setSelectedFile(null)}
                                  disabled={!selectedFile || bulkUploading}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                          
                          {selectedFile && (
                            <div className="text-xs text-green-600 bg-white p-2 rounded border border-green-200">
                              Selected: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                            </div>
                          )}
                          
                          <div className="text-xs text-green-600 bg-white p-3 rounded-lg border border-green-200">
                            <div className="font-semibold text-green-800 mb-1">Excel Upload Requirements:</div>
                            <ul className="space-y-1">
                              <li>• Degree Type, Faculty and Semester must be selected above</li>
                              {degreeType === "MASTER" ? (
                                <li>• Master: Shift and Department are required for all semesters (1-5)</li>
                              ) : (
                                <>
                                  <li>• For semesters 1-7: Shift is required, Department should NOT be selected</li>
                                  <li>• For semesters 8-9: Department is required, Shift should NOT be selected</li>
                                </>
                              )}
                              <li>• Upload mode must be selected</li>
                              <li>• Excel format: Student codes in first column, course codes as headers</li>
                              <li>• Example format:</li>
                              <li className="pl-4 font-mono text-xs">
                                studentCode | CSC12 | CS3100 | CSE10 | CS301 | CT102
                              </li>
                              <li className="pl-4 font-mono text-xs">
                                FBM/25/E001 | 85    | 92     | 78    | 88    | 95
                              </li>
                              <li>• System will automatically detect course codes from headers</li>
                              <li>• All other text will be ignored</li>
                            </ul>
                          </div>
                          
                          <Button
                            type="button"
                            onClick={() => selectedFile && handleBulkUpload()}
                            disabled={!selectedFile || !bulkFaculty || !bulkSemester || !uploadMode || bulkUploading}
                            className="w-full bg-green-600 hover:bg-green-700"
                          >
                            {bulkUploading ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Uploading...
                              </>
                            ) : (
                              <>
                                <Upload className="h-4 w-4 mr-2" />
                                Upload Excel File
                              </>
                            )}
                          </Button>
                        </div>
                      </div>

                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        <div className="space-y-2">
                          <Label className="text-sm font-semibold">Degree Type *</Label>
                          <Select
                            value={degreeType}
                            onValueChange={(v) => setDegreeType(v as "BACHELOR" | "MASTER")}
                          >
                            <SelectTrigger className="bg-white border-slate-300">
                              <SelectValue placeholder="Select degree type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="BACHELOR">Bachelor</SelectItem>
                              <SelectItem value="MASTER">Master</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm font-semibold">Faculty *</Label>
                          <Select
                            value={bulkFaculty}
                            onValueChange={(value) => {
                              setBulkFaculty(value)
                              if (showBulkDepartment) {
                                fetchDepartments(value)
                              }
                            }}
                            disabled={!degreeType}
                          >
                            <SelectTrigger className="bg-white border-slate-300">
                              <SelectValue placeholder="Select faculty" />
                            </SelectTrigger>
                            <SelectContent>
                              {loadingFaculties ? (
                                <SelectItem value="loading" disabled>
                                  Loading faculties...
                                </SelectItem>
                              ) : faculties.length > 0 ? (
                                faculties.map((facultyItem) => (
                                  <SelectItem key={facultyItem.id} value={facultyItem.id}>
                                    {facultyItem.displayName || facultyItem.name || facultyItem.id}
                                  </SelectItem>
                                ))
                              ) : (
                                <SelectItem value="no-faculties" disabled>
                                  No faculties found
                                </SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-sm font-semibold">Semester *</Label>
                          <Select value={bulkSemester} onValueChange={setBulkSemester} disabled={!degreeType}>
                            <SelectTrigger className="bg-white border-slate-300">
                              <SelectValue placeholder="Select semester" />
                            </SelectTrigger>
                            <SelectContent>
                              {(degreeType === "MASTER" ? [1,2,3,4,5] : [1,2,3,4,5,6,7,8,9]).map((sem) => (
                                <SelectItem key={sem} value={sem.toString()}>
                                  Semester {sem}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-sm font-semibold">Upload Mode *</Label>
                          <Select value={uploadMode} onValueChange={(v) => setUploadMode(v as "insert" | "upsert")}>
                            <SelectTrigger className="bg-white border-slate-300">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="insert">Insert Only</SelectItem>
                              <SelectItem value="upsert">Update Existing</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {/* Shift Selection - Bachelor's 1-7; Master's always */}
                      {((degreeType === "BACHELOR" && bulkSemester && parseInt(bulkSemester) >= 1 && parseInt(bulkSemester) <= 7) || (degreeType === "MASTER" && bulkSemester)) && (
                        <div className="space-y-2">
                          <Label className="text-sm font-semibold">Shift *</Label>
                          <Select value={bulkShift} onValueChange={setBulkShift}>
                            <SelectTrigger className="bg-white border-slate-300">
                              <SelectValue placeholder="Select shift" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="M">Morning</SelectItem>
                              <SelectItem value="A">Afternoon</SelectItem>
                              <SelectItem value="E">Evening</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      {/* Department Selection - Bachelor's 8-9; Master's always */}
                      {(((degreeType === "BACHELOR") && bulkSemester && parseInt(bulkSemester) >= 8 && parseInt(bulkSemester) <= 9) || (degreeType === "MASTER" && bulkSemester)) && (
                        <div className="space-y-2">
                          <Label className="text-sm font-semibold">Department *</Label>
                          <Select value={bulkDepartment} onValueChange={setBulkDepartment}>
                            <SelectTrigger className="bg-white border-slate-300">
                              <SelectValue placeholder="Select department" />
                            </SelectTrigger>
                            <SelectContent>
                              {loadingDepartments ? (
                                <SelectItem value="loading" disabled>
                                  Loading departments...
                                </SelectItem>
                              ) : departments.length > 0 ? (
                                departments.map((d) => (
                                  <SelectItem key={d.id} value={d.id}>
                                    {d.name}
                                  </SelectItem>
                                ))
                              ) : (
                                <SelectItem value="no-departments" disabled>
                                  No departments found
                                </SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      <Button
                        onClick={handleBulkUpload}
                        className="w-full bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white font-semibold py-3 rounded-xl shadow-lg hover:shadow-xl transition-all"
                        disabled={bulkUploading || !selectedFile}
                      >
                        {bulkUploading ? (
                          <div className="flex items-center gap-2">
                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                            Processing...
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Upload className="h-4 w-4" />
                            Upload Excel File
                          </div>
                        )}
                      </Button>
                    </div>

                    <div className="space-y-4">
                      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                        <h4 className="font-semibold text-blue-800 mb-2">File Requirements:</h4>
                        <ul className="text-sm text-blue-700 space-y-1">
                          <li className="flex items-start gap-2">
                            <CheckCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                            <span>Excel format (.xlsx, .xls)</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                            <span>Required columns: studentCode, courseCode, totalScore</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                            <span>Each row: one student result for one course</span>
                          </li>
                        </ul>
                      </div>

                      <Button
                        variant="outline"
                        className="w-full bg-white border-slate-300 hover:bg-slate-50"
                        onClick={() => {
                          const headers = ["studentCode", "courseCode", "totalScore"]
                          const sample = [
                            "FCIT/25/M001,CS101,85",
                            "FCIT/25/M001,CS102,92",
                            "FCIT/25/M001,CS103,78",
                            "FCIT/25/M002,CS101,88",
                            "FCIT/25/M002,CS102,95"
                          ]
                          const csvContent = headers.join(",") + "\n" + sample.join("\n")
                          const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
                          const url = URL.createObjectURL(blob)
                          const a = document.createElement("a")
                          a.href = url
                          a.download = "results-template.csv"
                          document.body.appendChild(a)
                          a.click()
                          a.remove()
                          URL.revokeObjectURL(url)
                        }}
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Download Template
                      </Button>
                    </div>
                  </CardContent>
                ) : (
                  <CardContent className="p-6 text-center">
                    <Button
                      onClick={() => setShowBulkForm(true)}
                      className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Show Bulk Upload Form
                    </Button>
                  </CardContent>
                )}
              </Card>
              
              {uploadResults && uploadResults.failures > 0 && (
                <div className="border-t border-slate-200">
                  <div className="space-y-4">
                    <h4 className="font-semibold text-slate-900">Upload Results</h4>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="bg-green-50 p-3 rounded-lg border border-green-200">
                        <div className="text-2xl font-bold text-green-700">{uploadResults.successes}</div>
                        <div className="text-sm text-green-600">Successes</div>
                      </div>
                      <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
                        <div className="text-2xl font-bold text-blue-700">{uploadResults.created}</div>
                        <div className="text-sm text-blue-600">Created</div>
                      </div>
                      <div className="bg-yellow-50 p-3 rounded-lg border border-yellow-200">
                        <div className="text-2xl font-bold text-yellow-700">{uploadResults.updated}</div>
                        <div className="text-sm text-yellow-600">Updated</div>
                      </div>
                      <div className="bg-red-50 p-3 rounded-lg border border-red-200">
                        <div className="text-2xl font-bold text-red-700">{uploadResults.failures}</div>
                        <div className="text-sm text-red-600">Failures</div>
                      </div>
                    </div>
                    
                    <div className="text-sm text-slate-600">
                      Total processed: {uploadResults.total} | Success rate: {uploadResults.total > 0 ? Math.round((uploadResults.successes / uploadResults.total) * 100) : 0}%
                    </div>
                  </div>
                </div>
              )}
              
              {uploadFailures.length > 0 && (
                <div className="border-t border-slate-200">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold text-slate-900">Upload Failures ({uploadFailures.length})</h4>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setUploadFailures([])
                          setUploadResults(null)
                        }}
                        className="text-slate-600 hover:text-slate-900"
                      >
                        <X className="h-4 w-4 mr-1" />
                        Clear
                      </Button>
                    </div>
                    
                    <div className="max-h-64 overflow-y-auto space-y-2">
                      {uploadFailures.map((failure, index) => (
                        <div key={index} className="bg-red-50 border border-red-200 rounded-lg p-3">
                          <div className="flex items-start gap-3">
                            <div className="bg-red-100 text-red-800 text-xs font-semibold px-2 py-1 rounded">
                              Row {failure.row}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-red-800 font-medium">{failure.error}</p>
                              {(failure.studentCode || failure.courseCode) && (
                                <p className="text-xs text-red-600 mt-1">
                                  {failure.studentCode && <span>Student: {failure.studentCode}</span>}
                                  {failure.studentCode && failure.courseCode && <span> • </span>}
                                  {failure.courseCode && <span>Course: {failure.courseCode}</span>}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </AdminLayout>
  )
}

export default function AdminResultsPage() {
  return (
    <ProtectedRoute allowedRoles={["ADMIN", "SUPERADMIN"]}>
      <AdminResultsContent />
    </ProtectedRoute>
  )
}