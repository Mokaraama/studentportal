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

interface Course {
  id: string
  courseCode: string
  name: string
  credits: number
  semesterOffered: number
  facultyId: string
  departmentId?: string
  lecturerName?: string
  lecturerEmail?: string
  lecturerPhone?: string
  isActive: boolean
  faculty: {
    id: string
    name: string
    code: string
  }
  department?: {
    id: string
    name: string
    code: string
  }
}

interface EditCourseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  course: Course
  onSuccess: () => void
}

export function EditCourseDialog({ open, onOpenChange, course, onSuccess }: EditCourseDialogProps) {
  const [loading, setLoading] = useState(false)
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
    isActive: true,
  })

  const [faculties, setFaculties] = useState<Array<{ id: string; name: string; code: string; displayName?: string }>>([])
  const [departments, setDepartments] = useState<Array<{ id: string; name: string; code: string }>>([])
  const [loadingDepts, setLoadingDepts] = useState(false)

  // Populate form when course changes
  useEffect(() => {
    if (course) {
      setFormData({
        courseCode: course.courseCode,
        name: course.name,
        credits: course.credits.toString(),
        semesterOffered: course.semesterOffered.toString(),
        facultyId: course.facultyId,
        departmentId: course.departmentId || "",
        lecturerName: course.lecturerName || "",
        lecturerEmail: course.lecturerEmail || "",
        lecturerPhone: course.lecturerPhone || "",
        isActive: course.isActive,
      })
    }
  }, [course])

  // Fetch faculties on mount
  useEffect(() => {
    async function loadFaculties() {
      try {
        const res = await apiClient.get("/api/admin/faculties")
        if (res.success && Array.isArray(res.data)) {
          setFaculties(res.data)
        }
      } catch (e) {
        console.warn("Failed to load faculties", e)
      }
    }
    if (open) {
      loadFaculties()
    }
  }, [open])

  // Fetch departments based on selected faculty and semester (8-9 only)
  useEffect(() => {
    const semester = Number(formData.semesterOffered)
    const shouldShowDepartment = semester >= 8 && semester <= 9

    if (shouldShowDepartment && formData.facultyId) {
      async function loadDepartments() {
        setLoadingDepts(true)
        try {
          const selectedFaculty = faculties.find(f => f.id === formData.facultyId)
          if (selectedFaculty) {
            const res = await apiClient.get(`/api/admin/departments?facultyId=${selectedFaculty.id}`)
            if (res.success && Array.isArray(res.data)) {
              setDepartments(res.data)
            } else {
              setDepartments([])
            }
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
      if (shouldShowDepartment === false) {
        setFormData((prev) => ({ ...prev, departmentId: "" }))
      }
    }
  }, [formData.semesterOffered, formData.facultyId, faculties])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const semester = Number(formData.semesterOffered)
      if (semester >= 8 && semester <= 9 && !formData.departmentId) {
        toast.error("Department is required for semester 8-9")
        setLoading(false)
        return
      }

      const response = await apiClient.put(`/api/admin/courses/${course.id}`, {
        courseCode: formData.courseCode,
        name: formData.name,
        credits: Number(formData.credits),
        semesterOffered: semester,
        facultyId: formData.facultyId,
        departmentId: formData.departmentId || null,
        lecturerName: formData.lecturerName || null,
        lecturerEmail: formData.lecturerEmail || null,
        lecturerPhone: formData.lecturerPhone || null,
        isActive: formData.isActive,
      })

      if (response.success) {
        onSuccess()
        onOpenChange(false)
      } else {
        const errorMsg = typeof response.error === 'string' 
          ? response.error 
          : response.error?.message || "Failed to update course"
        toast.error(errorMsg)
      }
    } catch (error) {
      console.error("Failed to update course:", error)
      toast.error("An error occurred while updating the course")
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (field: string, value: string | boolean) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }))
  }

  const semester = Number(formData.semesterOffered)
  const showDepartmentField = semester >= 8 && semester <= 9

  // Get the current faculty to check if we need to show department
 

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Course</DialogTitle>
          <DialogDescription>Update course details and information</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="courseCode">Course Code *</Label>
              <Input
                id="courseCode"
                placeholder="e.g., CS101"
                value={formData.courseCode}
                onChange={(e) => handleChange("courseCode", e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="credits">Credits *</Label>
              <Input
                id="credits"
                type="number"
                placeholder="e.g., 3"
                min="1"
                max="10"
                value={formData.credits}
                onChange={(e) => handleChange("credits", e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Course Name *</Label>
            <Input
              id="name"
              placeholder="e.g., Introduction to Computer Science"
              value={formData.name}
              onChange={(e) => handleChange("name", e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="semesterOffered">Semester Offered *</Label>
              <Select
                value={formData.semesterOffered}
                onValueChange={(value) => handleChange("semesterOffered", value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select semester" />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((sem) => (
                    <SelectItem key={sem} value={sem.toString()}>
                      Semester {sem}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="facultyId">Faculty *</Label>
              <Select value={formData.facultyId} onValueChange={(value) => handleChange("facultyId", value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select faculty" />
                </SelectTrigger>
                <SelectContent>
                  {faculties.length === 0 ? (
                    <div className="p-2 text-sm text-muted-foreground">Loading faculties...</div>
                  ) : (
                    faculties.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.displayName || f.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          {showDepartmentField && (
            <div className="space-y-2 p-3 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded">
              <Label htmlFor="departmentId">
                Department *
                <span className="text-xs text-muted-foreground ml-2">
                  (Required for final year courses - Semester 8-9)
                </span>
              </Label>
              <Select
                value={formData.departmentId}
                onValueChange={(value) => handleChange("departmentId", value)}
                disabled={loadingDepts || !formData.facultyId}
              >
                <SelectTrigger>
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
                      <SelectItem key={d.id} value={d.id}>
                        {d.name} ({d.code})
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              {loadingDepts && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  Loading departments...
                </div>
              )}
            </div>
          )}

          <div className="space-y-4 pt-4 border-t">
            <h4 className="font-medium">Lecturer Information (Optional)</h4>

            <div className="space-y-2">
              <Label htmlFor="lecturerName">Lecturer Name</Label>
              <Input
                id="lecturerName"
                placeholder="e.g., Dr. John Smith"
                value={formData.lecturerName}
                onChange={(e) => handleChange("lecturerName", e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="lecturerEmail">Lecturer Email</Label>
                <Input
                  id="lecturerEmail"
                  type="email"
                  placeholder="e.g., john.smith@university.edu"
                  value={formData.lecturerEmail}
                  onChange={(e) => handleChange("lecturerEmail", e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="lecturerPhone">Lecturer Phone</Label>
                <Input
                  id="lecturerPhone"
                  placeholder="e.g., +255 123 456 789"
                  value={formData.lecturerPhone}
                  onChange={(e) => handleChange("lecturerPhone", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-4 border-t">
            <Label htmlFor="isActive">Status</Label>
            <Select
              value={formData.isActive ? "active" : "inactive"}
              onValueChange={(value) => handleChange("isActive", value === "active")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Updating..." : "Update Course"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
