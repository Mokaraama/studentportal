"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { apiClient } from "@/lib/api/client"
import type { Faculty, Shift } from "@prisma/client"

interface StudentShape {
  studentCode: string
  name: string
  phone?: string
  faculty: string
  facultyId?: string
  degreeType: "BACHELOR" | "MASTER"
  departmentId?: string
  year: number
  shift: Shift
  currentSemester: number
  isActive: boolean
  isScholarship: boolean
}

interface EditStudentFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  student: StudentShape | null
  onSuccess: (updated: StudentShape) => void
  apiPrefix?: string // Allow specifying API prefix (admin or superadmin)
}

export function EditStudentForm({ open, onOpenChange, student, onSuccess, apiPrefix = "admin" }: EditStudentFormProps) {
  const [loading, setLoading] = useState(false)
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [departments, setDepartments] = useState<
    Array<{ id: string; name: string }>
  >([]);

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    faculty: "",
    departmentId: "",
    year: "",
    shift: "" as Shift,
    currentSemester: "",
    isActive: true,
    isScholarship: false,
  })

  // Populate form when student opens
  useEffect(() => {
    if (student && open) {
      setFormData({
        name: student.name,
        phone: student.phone || "",
        faculty: student.facultyId || "",
        departmentId: student.departmentId || "",
        year: student.year.toString(),
        shift: student.shift,
        currentSemester: student.currentSemester.toString(),
        isActive: student.isActive,
        isScholarship: student.isScholarship,
      })
    }
  }, [student, open]);

  useEffect(() => {
    async function getFaculties() {
      try {
        if (!student) return
        const degreeQuery = student.degreeType || "BACHELOR"
        const res = await apiClient.get(`/api/${apiPrefix}/faculties?degree=${degreeQuery}`);
        if (res.success && Array.isArray(res.data)) {
          const list = res.data as Faculty[]
          setFaculties(list);
          setFormData(prev => {
            if (student.facultyId) {
              return prev.faculty === student.facultyId
                ? prev
                : { ...prev, faculty: student.facultyId }
            }
            const match = list.find(f => f.displayName === student.faculty || f.name === student.faculty)
            return match && prev.faculty !== match.id ? { ...prev, faculty: match.id } : prev
          })
        } else {
          setFaculties([])
        }
      } catch (error) {
        console.error("Failed to fetch faculties", error);
        setFaculties([])
      }
    }

    if (open && student) {
      getFaculties();
    }
  }, [open, student, apiPrefix]);

  // Fetch departments when faculty changes
  useEffect(() => {
    if (!open || !student) {
      return
    }
    if (!formData.faculty) {
      setDepartments([])
      return
    }
    ;(async () => {
      try {
        const params = new URLSearchParams()
        params.append("facultyId", formData.faculty)
        params.append("degree", student.degreeType || "BACHELOR")
        const res = await apiClient.get(`/api/admin/departments?${params.toString()}`)
        if (res.success && Array.isArray(res.data)) {
          setDepartments(res.data.map((d: { id: string; name: string }) => ({ id: d.id, name: d.name })))
        } else {
          setDepartments([])
        }
      } catch {
        setDepartments([])
      }
    })()
  }, [formData.faculty, student, open])

  useEffect(() => {
    if (!open) return
    if (!formData.departmentId) return
    if (!departments.some(d => d.id === formData.departmentId)) {
      setFormData(prev => ({ ...prev, departmentId: "" }))
    }
  }, [departments, formData.departmentId, open])

  const handleFacultyChange = (value: string) => {
    setFormData(prev => ({
      ...prev,
      faculty: value === "none" ? "" : value,
      departmentId: "",
    }))
    setDepartments([])
  }

  const handleDepartmentChange = (value: string) => {
    setFormData(prev => ({
      ...prev,
      departmentId: value === "none" ? "" : value,
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!student) return
    setLoading(true)

    const payload: Record<string, unknown> = {
      name: formData.name,
      phone: formData.phone,
      ...(formData.faculty ? { facultyId: formData.faculty } : {}),
      departmentId: formData.departmentId || null,
      shift: formData.shift,
      currentSemester: formData.currentSemester ? parseInt(formData.currentSemester) : undefined,
      isActive: formData.isActive,
      isScholarship: formData.isScholarship,
    }

    try {
      const response = await apiClient.put<StudentShape>(`/api/${apiPrefix}/students/${encodeURIComponent(student.studentCode)}`, payload);

      if (response.success && response.data) {
        onSuccess(response.data)
        toast.success("Student updated successfully")
        onOpenChange(false)
      } else {
        const msg = typeof response.error === "string" ? response.error : response.error?.message || "Failed to update student"
        toast.error(msg)
      }
    } catch (error) {
      console.error(error)
      toast.error("Failed to update student")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Student - {student?.studentCode}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>

            {/* Phone */}
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                required
              />
            </div>

            {/* Faculty */}
            <div className="space-y-2">
              <Label htmlFor="faculty">Faculty</Label>
              <Select
                value={formData.faculty || "none"}
                onValueChange={handleFacultyChange}
                disabled={faculties.length === 0}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select faculty" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" disabled>
                    Select faculty
                  </SelectItem>
                  {faculties.map((faculty) => (
                    <SelectItem key={faculty.id} value={faculty.id}>
                      {faculty.displayName || faculty.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Department */}
            <div className="space-y-2">
              <Label htmlFor="department">Department (optional)</Label>
              <Select
                value={formData.departmentId || "none"}
                onValueChange={handleDepartmentChange}
                disabled={!formData.faculty}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent>
                  {departments.length === 0 ? (
                    <SelectItem value="none" disabled>
                      {formData.faculty ? "No departments available" : "Select a faculty first"}
                    </SelectItem>
                  ) : (
                    departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* Year (read-only) */}
            <div className="space-y-2">
              <Label htmlFor="year">Year (read-only)</Label>
              <Input
                id="year"
                type="number"
                value={formData.year}
                readOnly
                disabled
              />
            </div>

            {/* Shift */}
            <div className="space-y-2">
              <Label htmlFor="shift">Shift</Label>
              <Select
                value={formData.shift || "none"}
                onValueChange={(value) => setFormData({ ...formData, shift: value as Shift })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select shift" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" disabled>
                    Select shift
                  </SelectItem>
                  <SelectItem value="M">Morning</SelectItem>
                  <SelectItem value="A">Afternoon</SelectItem>
                  <SelectItem value="E">Evening</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Current Semester */}
            <div className="space-y-2">
              <Label htmlFor="currentSemester">Current Semester</Label>
              <Select
                value={formData.currentSemester || "none"}
                onValueChange={(value) => setFormData({ ...formData, currentSemester: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select semester" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" disabled>Select semester</SelectItem>
                  {(student?.degreeType === "MASTER" ? [1,2,3,4,5] : [1,2,3,4,5,6,7,8,9]).map((sem) => (
                    <SelectItem key={sem} value={sem.toString()}>Semester {sem}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Is Active */}
            <div className="space-y-2">
              <Label htmlFor="isActive">Active Status</Label>
              <Switch
                id="isActive"
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
              />
            </div>

            {/* Is Scholarship */}
            <div className="space-y-2">
              <Label htmlFor="isScholarship">Scholarship Status</Label>
              <Switch
                id="isScholarship"
                checked={formData.isScholarship}
                onCheckedChange={(checked) => setFormData({ ...formData, isScholarship: checked })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Updating..." : "Update Student"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
