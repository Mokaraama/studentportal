"use client"

import { useEffect, useMemo, useState, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { apiClient } from "@/lib/api/client"
import { TimeTableRow, type RowState, type FacultyOption, type CourseOption } from "./time-table-row"
import { fetchTimetable, createTimetableRows, updateTimetableEntry, deleteTimetableEntry } from "@/redux/slices/timetableSlice"

type DegreeType = "BACHELOR" | "MASTER"

export function AdminTimeTableForm() {
  const [degreeType, setDegreeType] = useState<DegreeType>("BACHELOR")
  const [semester, setSemester] = useState<number>(1)
  const [faculties, setFaculties] = useState<FacultyOption[]>([])
  const [coursesByFaculty, setCoursesByFaculty] = useState<Record<string, CourseOption[]>>({})
  const [rows, setRows] = useState<RowState[]>([])
  const [loading, setLoading] = useState(false)
  const [entries, setEntries] = useState<any[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editState, setEditState] = useState<{ startTime: string; endTime: string; lectureHall: string; shift: "M"|"A"|"E"; days: string[] }>({ startTime: "", endTime: "", lectureHall: "", shift: "M", days: [] })

  const semesterOptions = useMemo(() => {
    const max = degreeType === "MASTER" ? 5 : 9
    return Array.from({ length: max }, (_, i) => i + 1)
  }, [degreeType])

  const loadFaculties = useCallback(async () => {
    const res = await apiClient.get<FacultyOption[]>(`/api/admin/faculties?degree=${degreeType}`)
    if (res.success && res.data) setFaculties(res.data as any)
  }, [degreeType])

  useEffect(() => {
    loadFaculties()
  }, [loadFaculties])

  const loadCourses = async (facultyId: string) => {
    if (!facultyId) return
    const res = await apiClient.get<CourseOption[]>(`/api/admin/courses?facultyId=${encodeURIComponent(facultyId)}`)
    if (res.success && res.data) setCoursesByFaculty(prev => ({ ...prev, [facultyId]: res.data as any }))
  }

  const addRow = () => {
    setRows(prev => ([...prev, { days: [], shift: "M", lectureHall: "", startTime: "", endTime: "" }]))
  }

  const removeRow = (idx: number) => {
    setRows(prev => prev.filter((_, i) => i !== idx))
  }

  const updateRow = (idx: number, next: RowState) => {
    setRows(prev => prev.map((r, i) => i === idx ? next : r))
  }

  const submit = async () => {
    try {
      setLoading(true)
      const payload = rows.map(r => ({
        degreeType,
        semester,
        facultyId: r.facultyId!,
        courseId: r.courseId!,
        day: r.days?.[0] || "",
        session: 1,
        shift: r.shift,
        lectureHall: r.lectureHall,
        startTime: r.startTime,
        endTime: r.endTime,
        notes: r.notes ?? null,
      }))

      const res = await createTimetableRows(payload)
      if (res.success) {
        toast.success("Timetable entries created")
        setRows([])
        await refreshEntries()
      } else {
        const details = (res.error as any)?.details as { index: number; message: string }[] | undefined
        if (details && details.length) {
          const messages = details.map(d => `Row ${d.index + 1}: ${d.message}`).join("\n")
          toast.error(messages)
        } else {
          toast.error(res.error?.message || "Failed to create entries")
        }
      }
    } finally {
      setLoading(false)
    }
  }

  const refreshEntries = async () => {
    const res = await fetchTimetable({ degreeType, semester })
    if (res.success && res.data) setEntries(res.data as any)
  }

  useEffect(() => {
    refreshEntries()
  }, [degreeType, semester])

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Timetable Management</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-sm font-medium">Degree Type</label>
            <Select value={degreeType} onValueChange={(v) => { setDegreeType(v as DegreeType); setSemester(1) }}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Select degree" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="BACHELOR">Bachelor</SelectItem>
                <SelectItem value="MASTER">Master</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm font-medium">Semester</label>
            <Select value={String(semester)} onValueChange={(v) => setSemester(Number(v))}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Select semester" /></SelectTrigger>
              <SelectContent>
                {semesterOptions.map(s => (<SelectItem key={s} value={String(s)}>{s}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <Button onClick={addRow} variant="outline">+ Add Row</Button>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="text-sm text-muted-foreground">Use + Add Row to create entries.</div>
        ) : (
          <div className="space-y-4">
            {rows.map((row, idx) => (
              <TimeTableRow
                key={idx}
                index={idx}
                degreeType={degreeType}
                semester={semester}
                value={row}
                onChange={(next) => updateRow(idx, next)}
                onRemove={() => removeRow(idx)}
                faculties={faculties}
                loadCourses={loadCourses}
                coursesByFaculty={coursesByFaculty}
              />
            ))}
            <div className="flex justify-end">
              <Button onClick={submit} disabled={loading}>Submit</Button>
            </div>
          </div>
        )}

        <div className="mt-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-lg font-semibold">Existing Entries</h3>
            <Button variant="outline" onClick={refreshEntries}>Refresh</Button>
          </div>
          {entries.length === 0 ? (
            <div className="text-sm text-muted-foreground">No timetable entries for the selected degree and semester.</div>
          ) : (
            <div className="grid gap-3">
              {entries.map((e) => (
                <div key={e.id} className="border rounded-lg p-3">
                  {editingId === e.id ? (
                    <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
                      <div>
                        <label className="text-sm">Start</label>
                        <input type="time" className="mt-1 border rounded p-2 w-full" value={editState.startTime} onChange={(ev) => setEditState(s => ({ ...s, startTime: ev.target.value }))} />
                      </div>
                      <div>
                        <label className="text-sm">End</label>
                        <input type="time" className="mt-1 border rounded p-2 w-full" value={editState.endTime} onChange={(ev) => setEditState(s => ({ ...s, endTime: ev.target.value }))} />
                      </div>
                      <div>
                        <label className="text-sm">Hall</label>
                        <input className="mt-1 border rounded p-2 w-full" value={editState.lectureHall} onChange={(ev) => setEditState(s => ({ ...s, lectureHall: ev.target.value }))} />
                      </div>
                      <div>
                        <label className="text-sm">Shift</label>
                        <Select value={editState.shift} onValueChange={(v) => setEditState(s => ({ ...s, shift: v as any }))}>
                          <SelectTrigger className="mt-1"><SelectValue placeholder="Shift" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="M">Morning</SelectItem>
                            <SelectItem value="A">Afternoon</SelectItem>
                            <SelectItem value="E">Evening</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="md:col-span-2">
                        <label className="text-sm">Days</label>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {["Mon","Tue","Wed","Thu","Fri","Sat"].map(d => (
                            <label key={d} className="flex items-center gap-2 text-sm">
                              <input type="checkbox" checked={editState.days.includes(d)} onChange={(ev) => {
                                const set = new Set(editState.days)
                                if (ev.target.checked) set.add(d); else set.delete(d)
                                setEditState(s => ({ ...s, days: Array.from(set) }))
                              }} />{d}
                            </label>
                          ))}
                        </div>
                      </div>
                      <div className="md:col-span-6 flex justify-end gap-2">
                        <Button variant="outline" onClick={() => { setEditingId(null) }}>Cancel</Button>
                        <Button onClick={async () => {
                          const res = await updateTimetableEntry(e.id, { startTime: editState.startTime, endTime: editState.endTime, lectureHall: editState.lectureHall, shift: editState.shift as any, day: editState.days?.[0] || "" })
                          if (res.success) { toast.success("Updated"); setEditingId(null); refreshEntries() } else { toast.error(res.error?.message || "Update failed") }
                        }}>Save</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium">{e.course?.courseCode} - {e.course?.name}</div>
                        <div className="text-sm text-muted-foreground">{e.days?.join(", ")} | {e.startTime} - {e.endTime} | Hall {e.lectureHall} | {e.shift === "M" ? "Morning" : e.shift === "A" ? "Afternoon" : "Evening"}</div>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" onClick={() => { setEditingId(e.id); setEditState({ startTime: e.startTime, endTime: e.endTime, lectureHall: e.lectureHall, shift: e.shift, days: e.days }) }}>Edit</Button>
                        <Button variant="destructive" onClick={async () => { const res = await deleteTimetableEntry(e.id); if (res.success) { toast.success("Deleted"); refreshEntries() } else { toast.error(res.error?.message || "Delete failed") } }}>Delete</Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
