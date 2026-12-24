"use client"

import { useEffect, useMemo } from "react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"

type DegreeType = "BACHELOR" | "MASTER"
type Shift = "M" | "A" | "E"

export type FacultyOption = { id: string; name: string; displayName: string }
export type CourseOption = { id: string; name: string; courseCode: string }

export interface RowState {
  facultyId?: string
  courseId?: string
  days: string[]
  shift: Shift
  lectureHall: string
  startTime: string
  endTime: string
  notes?: string
}

const DAY_OPTIONS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const DEFAULT_TIMES: Record<Shift, { 1: { start: string; end: string }; 2: { start: string; end: string } }> = {
  M: { 1: { start: "08:00", end: "09:30" }, 2: { start: "10:00", end: "11:30" } },
  A: { 1: { start: "14:00", end: "15:30" }, 2: { start: "16:00", end: "17:30" } },
  E: { 1: { start: "18:00", end: "19:30" }, 2: { start: "20:00", end: "21:00" } },
}

export function TimeTableRow({
  index,
  degreeType,
  semester,
  value,
  onChange,
  onRemove,
  faculties,
  loadCourses,
  coursesByFaculty,
}: {
  index: number
  degreeType: DegreeType
  semester: number
  value: RowState
  onChange: (next: RowState) => void
  onRemove: () => void
  faculties: FacultyOption[]
  loadCourses: (facultyId: string) => void
  coursesByFaculty: Record<string, CourseOption[]>
}) {
  useEffect(() => {
    if (value.facultyId && !coursesByFaculty[value.facultyId]) {
      loadCourses(value.facultyId)
    }
  }, [value.facultyId])

  const courses = useMemo(() => (value.facultyId ? (coursesByFaculty[value.facultyId] || []) : []), [coursesByFaculty, value.facultyId])

  return (
    <div className="grid grid-cols-1 md:grid-cols-6 gap-4 border rounded-lg p-4">
      <div>
        <label className="text-sm font-medium">Faculty</label>
        <Select value={value.facultyId} onValueChange={(v) => onChange({ ...value, facultyId: v, courseId: undefined })}>
          <SelectTrigger className="mt-1">
            <SelectValue placeholder="Select faculty" />
          </SelectTrigger>
          <SelectContent>
            {faculties.map(f => (
              <SelectItem key={f.id} value={f.id}>{f.displayName}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <label className="text-sm font-medium">Course</label>
        <Select value={value.courseId} onValueChange={(v) => onChange({ ...value, courseId: v })}>
          <SelectTrigger className="mt-1">
            <SelectValue placeholder="Select course" />
          </SelectTrigger>
          <SelectContent>
            {courses.map(c => (
              <SelectItem key={c.id} value={c.id}>{c.courseCode} - {c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <label className="text-sm font-medium">Shift</label>
        <Select value={value.shift} onValueChange={(v) => {
          const sh = v as Shift
          if (degreeType === "BACHELOR" && semester >= 1 && semester <= 9) {
            const times = DEFAULT_TIMES[sh][1]
            onChange({ ...value, shift: sh, startTime: times.start, endTime: times.end })
          } else {
            onChange({ ...value, shift: sh })
          }
        }}>
          <SelectTrigger className="mt-1">
            <SelectValue placeholder="Select shift" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="M">Morning</SelectItem>
            <SelectItem value="A">Afternoon</SelectItem>
            <SelectItem value="E">Evening</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div>
        <label className="text-sm font-medium">Lecture Hall</label>
        <Input className="mt-1" value={value.lectureHall} onChange={(e) => onChange({ ...value, lectureHall: e.target.value })} placeholder="H1" />
      </div>

      <div>
        <label className="text-sm font-medium">Start</label>
        <Input type="time" className="mt-1" value={value.startTime} onChange={(e) => onChange({ ...value, startTime: e.target.value })} />
      </div>

      <div>
        <label className="text-sm font-medium">End</label>
        <Input type="time" className="mt-1" value={value.endTime} onChange={(e) => onChange({ ...value, endTime: e.target.value })} />
      </div>

      <div className="md:col-span-6">
        <label className="text-sm font-medium">Days</label>
        <div className="flex flex-wrap gap-3 mt-2">
          {DAY_OPTIONS.map(d => (
            <label key={d} className="flex items-center gap-2">
              <Checkbox checked={value.days.includes(d)} onCheckedChange={(checked) => {
                const next = new Set(value.days)
                if (checked) next.add(d)
                else next.delete(d)
                onChange({ ...value, days: Array.from(next) })
              }} />
              <span className="text-sm">{d}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="md:col-span-5">
        <label className="text-sm font-medium">Notes</label>
        <Input className="mt-1" value={value.notes || ""} onChange={(e) => onChange({ ...value, notes: e.target.value })} placeholder="Optional" />
      </div>
      <div className="md:col-span-1 flex items-end">
        <Button variant="destructive" className="w-full" onClick={onRemove}>Remove</Button>
      </div>
    </div>
  )
}
