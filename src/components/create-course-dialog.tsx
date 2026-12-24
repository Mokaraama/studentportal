"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { apiClient } from "@/lib/api/client"
import { toast } from "sonner"

interface CreateCourseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function CreateCourseDialog({ open, onOpenChange, onSuccess }: CreateCourseDialogProps) {
  const [loading, setLoading] = useState(false)
  const [expandedSections, setExpandedSections] = useState({
    lecturer: false,
  })
  const [formData, setFormData] = useState({
    courseCode: "",
    name: "",
    credits: "",
    semesterOffered: "",
    facultyId: "",
    departmentId: "",
    lecturerName: "",
    lecturerEmail: "",
    lecturerPhone: "",
    degree: "BACHELOR",
  })

  const [faculties, setFaculties] = useState<Array<{ id: string; name: string; displayName?: string }>>([])
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([])
  const [loadingDepts, setLoadingDepts] = useState(false)

  useEffect(() => {
    async function loadFaculties() {
      try {
        const res = await apiClient.get(`/api/admin/faculties?degree=${formData.degree}`)
        if (res.success && Array.isArray(res.data)) {
          setFaculties(res.data)
        }
      } catch (e) {
        console.warn("Failed to load faculties", e)
      }
    }
    loadFaculties()
  }, [formData.degree])

  useEffect(() => {
    const semester = Number(formData.semesterOffered)
    const isBachelor = formData.degree === "BACHELOR"
    const shouldShowDepartment =
      (isBachelor && semester >= 8 && semester <= 9 && !!formData.facultyId) ||
      (!isBachelor && !!formData.facultyId)

    if (shouldShowDepartment && formData.facultyId) {
      async function loadDepartments() {
        setLoadingDepts(true)
        try {
          const res = await apiClient.get(`/api/admin/departments?facultyId=${encodeURIComponent(formData.facultyId)}&degree=${encodeURIComponent(formData.degree)}`)
          if (res.success && Array.isArray(res.data)) {
            setDepartments(res.data as Array<{ id: string; name: string }>)
          } else {
            setDepartments([])
          }
        } catch (e) {
          console.warn("Failed to load departments", e)
          setDepartments([])
        } finally {
          setLoadingDepts(false)
        }
      }
      loadDepartments()
    } else {
      setDepartments([])
      // Reset selected department when field is hidden
      setFormData((prev) => ({ ...prev, departmentId: "" }))
    }
  }, [formData.semesterOffered, formData.facultyId, formData.degree])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      if (!formData.courseCode.trim() || !formData.name.trim()) {
        toast.error("Course code and name are required")
        setLoading(false)
        return
      }

      const creditsNum = Number(formData.credits)
      if (!Number.isFinite(creditsNum) || creditsNum <= 0) {
        toast.error("Credits must be a positive number")
        setLoading(false)
        return
      }

      const semNum = Number(formData.semesterOffered)
      if (!Number.isFinite(semNum)) {
        toast.error("Semester selection is required")
        setLoading(false)
        return
      }
      if (!formData.facultyId) {
        toast.error("Faculty is required")
        setLoading(false)
        return
      }

      const semester = semNum
      const isBachelor = formData.degree === "BACHELOR"
      const requireDepartment = (isBachelor && semester >= 8 && semester <= 9) || (!isBachelor && !!formData.facultyId)
      if (requireDepartment && !formData.departmentId) {
        toast.error(isBachelor ? "Department is required for semester 8-9" : "Department is required for master courses")
        setLoading(false)
        return
      }

      const payload = {
        courseCode: formData.courseCode.trim().toUpperCase(),
        name: formData.name.trim(),
        credits: Number(formData.credits),
        semesterOffered: Number(formData.semesterOffered),
        facultyId: formData.facultyId,
        departmentId: requireDepartment ? formData.departmentId : undefined,
        lecturerName: formData.lecturerName?.trim() || undefined,
        lecturerEmail: formData.lecturerEmail?.trim() || undefined,
        lecturerPhone: formData.lecturerPhone?.trim() || undefined,
      }

      const response = await apiClient.post("/api/admin/courses", payload)

      if (response.success) {
        onSuccess()
        onOpenChange(false)
        setFormData({
          courseCode: "",
          name: "",
          credits: "",
          semesterOffered: "",
          facultyId: "",
          departmentId: "",
          lecturerName: "",
          lecturerEmail: "",
          lecturerPhone: "",
          degree: "BACHELOR",
        })
      } else {
        const message = typeof response.error === "string" 
          ? response.error 
          : (response.error?.message || "Failed to create course")
        toast.error(message)
      }
    } catch (error) {
      console.error("Failed to create course:", error)
      toast.error("Failed to create course")
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }))
  }

  const semester = Number(formData.semesterOffered)
  const isBachelor = formData.degree === "BACHELOR"
  const showDepartmentField = (isBachelor && semester >= 8 && semester <= 9) || (!isBachelor && !!formData.facultyId)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <div className="animate-in fade-in duration-300">
          <DialogHeader className="pb-6">
            <DialogTitle className="text-2xl">Create New Course</DialogTitle>
            <DialogDescription>Add a new course to the university curriculum</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Degree Type Section */}
            <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-500 fill-mode-both" style={{ animationDelay: "50ms" }}>
              <Label className="text-base font-semibold">Degree Type *</Label>
              <div className="flex items-center gap-6 bg-muted/50 p-4 rounded-lg transition-colors hover:bg-muted/70">
                <div className="flex items-center gap-3 cursor-pointer group">
                  <input
                    type="radio"
                    id="degree-bachelor"
                    name="degree"
                    checked={formData.degree === "BACHELOR"}
                    onChange={() => handleChange("degree", "BACHELOR")}
                    className="w-4 h-4 cursor-pointer transition-transform group-hover:scale-110"
                  />
                  <Label htmlFor="degree-bachelor" className="cursor-pointer text-base">Bachelor</Label>
                </div>
                <div className="flex items-center gap-3 cursor-pointer group">
                  <input
                    type="radio"
                    id="degree-master"
                    name="degree"
                    checked={formData.degree === "MASTER"}
                    onChange={() => handleChange("degree", "MASTER")}
                    className="w-4 h-4 cursor-pointer transition-transform group-hover:scale-110"
                  />
                  <Label htmlFor="degree-master" className="cursor-pointer text-base">Master</Label>
                </div>
              </div>
            </div>

            {/* Course Details Grid */}
            <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-500 fill-mode-both" style={{ animationDelay: "100ms" }}>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="courseCode" className="font-medium">Course Code *</Label>
                  <Input
                    id="courseCode"
                    placeholder="e.g., CS101"
                    value={formData.courseCode}
                    onChange={(e) => handleChange("courseCode", e.target.value)}
                    className="transition-all focus:ring-2 focus:ring-offset-1"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="credits" className="font-medium">Credits *</Label>
                  <Input
                    id="credits"
                    type="number"
                    min={1}
                    placeholder="e.g., 3"
                    value={formData.credits}
                    onChange={(e) => handleChange("credits", e.target.value)}
                    className="transition-all focus:ring-2 focus:ring-offset-1"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="name" className="font-medium">Course Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g., Introduction to Computer Science"
                  value={formData.name}
                  onChange={(e) => handleChange("name", e.target.value)}
                  className="transition-all focus:ring-2 focus:ring-offset-1"
                  required
                />
              </div>
            </div>

            {/* Semester & Faculty Section */}
            <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-500 fill-mode-both" style={{ animationDelay: "150ms" }}>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="semesterOffered" className="font-medium">Semester Offered *</Label>
                  <Select
                    value={formData.semesterOffered}
                    onValueChange={(value) => handleChange("semesterOffered", value)}
                  >
                    <SelectTrigger className="min-h-10 text-left transition-all">
                      <SelectValue placeholder="Select semester" />
                    </SelectTrigger>
                    <SelectContent>
                      {(formData.degree === "MASTER" ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 7, 8, 9]).map((sem) => (
                        <SelectItem key={sem} value={sem.toString()}>
                          Semester {sem}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="facultyId" className="font-medium">Faculty *</Label>
                  <Select value={formData.facultyId} onValueChange={(value) => handleChange("facultyId", value)}>
                    <SelectTrigger className="min-h-10 text-left transition-all">
                      <SelectValue placeholder="Select faculty" />
                    </SelectTrigger>
                    <SelectContent>
                      {faculties.length === 0 ? (
                        <div className="p-2 text-sm text-muted-foreground">No faculties available</div>
                      ) : (
                        faculties.map((f) => (
                          <SelectItem key={f.id} value={f.id} className="truncate">
                            {f.displayName || f.name}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Department Section - Expandable */}
            {showDepartmentField && (
              <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300 fill-mode-both">
                <div className="p-4 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg transition-all hover:shadow-md">
                  <Label htmlFor="departmentId" className="font-medium block mb-3">
                    Department * 
                    <span className="text-xs text-muted-foreground ml-2">
                      {isBachelor
                        ? "(Required for final year Bachelor courses - Semester 8-9)"
                        : "(Required for Master courses)"}
                    </span>
                  </Label>
                  <Select
                    value={formData.departmentId}
                    onValueChange={(value) => handleChange("departmentId", value)}
                    disabled={loadingDepts || !formData.facultyId}
                  >
                    <SelectTrigger className="min-h-10 text-left transition-all">
                      <SelectValue 
                        placeholder={
                          !formData.facultyId 
                            ? "Select faculty first" 
                            : loadingDepts 
                              ? "Loading departments..." 
                              : "Select department"
                        } 
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.length === 0 && !loadingDepts ? (
                        <div className="p-2 text-sm text-muted-foreground">
                          {formData.facultyId ? "No departments available for this faculty" : "Select a faculty first"}
                        </div>
                      ) : (
                        departments.map((d) => (
                          <SelectItem key={d.id} value={d.id} className="truncate">
                            {d.name}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                  {loadingDepts && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mt-3 animate-in fade-in duration-300">
                      <div className="h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                      Loading departments...
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Lecturer Information - Collapsible Section */}
            <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-500 fill-mode-both" style={{ animationDelay: "200ms" }}>
              <button
                type="button"
                onClick={() => setExpandedSections(prev => ({ ...prev, lecturer: !prev.lecturer }))}
                className="w-full flex items-center justify-between p-4 bg-muted hover:bg-muted/80 rounded-lg transition-all duration-300 group"
              >
                <h4 className="font-semibold text-base group-hover:translate-x-1 transition-transform">Lecturer Information <span className="text-xs text-muted-foreground font-normal">(Optional)</span></h4>
                <svg 
                  className={`w-5 h-5 transition-transform duration-300 ${expandedSections.lecturer ? 'rotate-180' : ''}`}
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                </svg>
              </button>

              {expandedSections.lecturer && (
                <div className="space-y-4 p-4 bg-muted/30 rounded-lg border border-muted animate-in fade-in slide-in-from-top-2 duration-300 fill-mode-both">
                  <div className="space-y-2">
                    <Label htmlFor="lecturerName" className="font-medium">Lecturer Name</Label>
                    <Input
                      id="lecturerName"
                      placeholder="e.g., Dr. John Smith"
                      value={formData.lecturerName}
                      onChange={(e) => handleChange("lecturerName", e.target.value)}
                      className="transition-all focus:ring-2 focus:ring-offset-1"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="lecturerEmail" className="font-medium">Lecturer Email</Label>
                      <Input
                        id="lecturerEmail"
                        type="email"
                        placeholder="e.g., john.smith@university.edu"
                        value={formData.lecturerEmail}
                        onChange={(e) => handleChange("lecturerEmail", e.target.value)}
                        className="transition-all focus:ring-2 focus:ring-offset-1"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="lecturerPhone" className="font-medium">Lecturer Phone</Label>
                      <Input
                        id="lecturerPhone"
                        placeholder="e.g., +255 123 456 789"
                        value={formData.lecturerPhone}
                        onChange={(e) => handleChange("lecturerPhone", e.target.value)}
                        className="transition-all focus:ring-2 focus:ring-offset-1"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-3 pt-6 border-t animate-in fade-in slide-in-from-top-2 duration-500 fill-mode-both" style={{ animationDelay: "250ms" }}>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => onOpenChange(false)}
                className="transition-all hover:scale-105"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={loading}
                className="transition-all hover:scale-105 disabled:scale-100"
              >
                {loading ? "Creating..." : "Create Course"}
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  )
}
