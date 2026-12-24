"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { apiClient } from "@/lib/api/client"
import { fetchTimetable, createTimetableRows, updateTimetableEntry, deleteTimetableForScope, deleteTimetableForDay } from "@/redux/slices/timetableSlice"

type DegreeType = "BACHELOR" | "MASTER"
type Shift = "M" | "A" | "E"

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"]

type Faculty = { id: string; name: string; displayName: string }
type Course = { id: string; name: string; courseCode: string; semesterOffered: number; department?: { id: string; name: string } }

type SessionRow = {
  courseId?: string
  lectureHall?: string
  startTime?: string
  endTime?: string
  shift?: Shift | null
}

export function SuperadminTimetableManager() {
  const [degreeType, setDegreeType] = useState<DegreeType>("BACHELOR")
  const [semester, setSemester] = useState(1)
  const [dayCount, setDayCount] = useState(5)
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [facultySearch, setFacultySearch] = useState<string>("")
  const [facultyId, setFacultyId] = useState<string>("")
  const [dayLabels, setDayLabels] = useState<string[]>(DAYS.slice(0, 5))
  const [courses, setCourses] = useState<Course[]>([])
  const [sessionRows, setSessionRows] = useState<{ [k: number]: { s1: SessionRow[]; s2: SessionRow[] } }>({})
  const [entries, setEntries] = useState<any[]>([])
  const [editMap, setEditMap] = useState<Record<string, { courseId?: string; lectureHall?: string; startTime?: string; endTime?: string; shift?: Shift | null; day?: string; session?: number }>>({})
  
  const [viewDegree, setViewDegree] = useState<DegreeType | "ALL">("ALL")
  const [viewSemester, setViewSemester] = useState<number | "ALL">("ALL")
  const [viewFacultyId, setViewFacultyId] = useState<string | "ALL">("ALL")

  const semesterOptions = useMemo(() => Array.from({ length: degreeType === "MASTER" ? 5 : 9 }, (_, i) => i + 1), [degreeType])

  const loadFaculties = useCallback(async () => {
    const res = await apiClient.get<Faculty[]>(`/api/admin/faculties?degree=${degreeType}`)
    if (res.success && res.data) {
      const list = res.data as any
      setFaculties(list)
      if (!list.find((f: Faculty) => f.id === facultyId)) setFacultyId(list[0]?.id || "")
    }
  }, [degreeType, facultyId])

  const loadCourses = useCallback(async () => {
    if (!facultyId) return
    const res = await apiClient.get<Course[]>(`/api/admin/courses?facultyId=${encodeURIComponent(facultyId)}&semester=${semester}`)
    if (res.success && res.data) setCourses(res.data as any)
  }, [facultyId, semester])

  const refreshEntries = useCallback(async () => {
    const params: { degreeType?: DegreeType; semester?: number; facultyId?: string } = {}
    if (viewDegree !== "ALL") params.degreeType = viewDegree
    if (viewSemester !== "ALL") params.semester = viewSemester as number
    if (viewFacultyId !== "ALL") params.facultyId = viewFacultyId
    const res = await fetchTimetable(params)
    if (res.success && res.data) setEntries(res.data as any)
  }, [viewDegree, viewSemester, viewFacultyId])

  useEffect(() => { loadFaculties() }, [loadFaculties])
  useEffect(() => { loadCourses() }, [loadCourses])
  useEffect(() => { refreshEntries() }, [refreshEntries])

  const updateDayLabel = (idx: number, label: string) => {
    const next = [...dayLabels]
    next[idx] = label
    setDayLabels(next)
  }

  const updateDayCount = (val: number) => {
    const count = Math.max(1, Math.min(5, val))
    setDayCount(count)
    setDayLabels(DAYS.slice(0, count))
  }

  const addRow = (dayIdx: number, session: 1 | 2) => {
    setSessionRows(prev => ({
      ...prev,
      [dayIdx]: { s1: (prev[dayIdx]?.s1 || []), s2: (prev[dayIdx]?.s2 || []), [session === 1 ? "s1" : "s2"]: [...(prev[dayIdx]?.[session === 1 ? "s1" : "s2"] || []), {}] } as any
    }))
  }

  const DEFAULT_TIMES: Record<Shift, { 1: { start: string; end: string }; 2: { start: string; end: string } }> = {
    M: { 1: { start: "08:00", end: "09:30" }, 2: { start: "10:00", end: "11:30" } },
    A: { 1: { start: "14:00", end: "15:30" }, 2: { start: "16:00", end: "17:30" } },
    E: { 1: { start: "18:00", end: "19:30" }, 2: { start: "20:00", end: "21:00" } },
  }

  const updateRow = (dayIdx: number, session: 1 | 2, rowIdx: number, row: SessionRow) => {
    setSessionRows(prev => {
      const s1 = prev[dayIdx]?.s1 || []
      const s2 = prev[dayIdx]?.s2 || []
      const target = session === 1 ? [...s1] : [...s2]
      target[rowIdx] = row
      return { ...prev, [dayIdx]: { s1: session === 1 ? target : s1, s2: session === 2 ? target : s2 } }
    })
  }

  const removeRow = (dayIdx: number, session: 1 | 2, rowIdx: number) => {
    setSessionRows(prev => {
      const s1 = prev[dayIdx]?.s1 || []
      const s2 = prev[dayIdx]?.s2 || []
      const target = session === 1 ? [...s1] : [...s2]
      target.splice(rowIdx, 1)
      return { ...prev, [dayIdx]: { s1: session === 1 ? target : s1, s2: session === 2 ? target : s2 } }
    })
  }

  const isBachelorUpper = degreeType === "BACHELOR" && (semester === 8 || semester === 9)

  const localConflicts = (): string[] => {
    const errs: string[] = []
    const seen: { key: string; start: number; end: number }[] = []
    for (let d = 0; d < dayCount; d++) {
      for (const sess of [1, 2] as const) {
        const rows = (sessionRows[d]?.[sess === 1 ? "s1" : "s2"] || [])
        rows.forEach((r) => {
          if (!r.lectureHall || !r.startTime || !r.endTime) return
          const start = parseInt(r.startTime.replace(":", ""))
          const end = parseInt(r.endTime.replace(":", ""))
          const key = `${dayLabels[d]}|${sess}|${r.lectureHall}`
          seen.forEach(s => {
            if (s.key === key) {
              const overlaps = start < s.end && s.start < end
              if (overlaps) errs.push(`Conflict: ${dayLabels[d]} Session ${sess} in ${r.lectureHall}`)
            }
          })
          seen.push({ key, start, end })
        })
      }
    }
    return Array.from(new Set(errs))
  }

  const submit = async () => {
    const errs = localConflicts()
    if (errs.length) { toast.error(errs.join("\n")); return }
    const payload: any[] = []
    for (let d = 0; d < dayCount; d++) {
      for (const sess of [1, 2] as const) {
        const rows = sessionRows[d]?.[sess === 1 ? "s1" : "s2"] || []
        rows.forEach(r => {
          if (!r.courseId || !r.lectureHall || !r.startTime || !r.endTime) return
          payload.push({
            degreeType,
            semester,
            facultyId,
            courseId: r.courseId,
            day: dayLabels[d],
            session: sess,
            shift: r.shift || "M",
            lectureHall: r.lectureHall,
            startTime: r.startTime,
            endTime: r.endTime,
            notes: null,
          })
        })
      }
    }
    const res = await createTimetableRows(payload)
    if (res.success) { toast.success("Timetable created"); refreshEntries(); setSessionRows({}) } else {
      const details = (res.error as any)?.details as { index: number; message: string }[] | undefined
      if (details?.length) toast.error(details.map(d => `Row ${d.index + 1}: ${d.message}`).join("\n"))
      else toast.error(res.error?.message || "Failed")
    }
  }

  const filteredCourses = useMemo(() => courses.filter(c => c.semesterOffered === semester), [courses, semester])

  return (
    <Card>
      <CardHeader>
        <CardTitle>{(() => { const f = faculties.find(ff => ff.id === facultyId); const deg = degreeType === "BACHELOR" ? "Bachelor" : "Master"; const sem = `Semester ${semester}`; return f ? `Timetable — ${f.displayName} • ${deg} • ${sem}` : "Superadmin Timetable Manager" })()}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="border rounded p-3 space-y-3">
          <div className="font-semibold">Filters</div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            <div>
              <label className="text-sm">Degree Type</label>
              <Select value={viewDegree} onValueChange={(v) => setViewDegree(v as any)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All</SelectItem>
                  <SelectItem value="BACHELOR">Bachelor</SelectItem>
                  <SelectItem value="MASTER">Master</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm">Faculty</label>
              <Select value={viewFacultyId} onValueChange={(v) => setViewFacultyId(v as any)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All</SelectItem>
                  {faculties.map(f => (<SelectItem key={f.id} value={f.id}>{f.displayName}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm">Semester</label>
              <Select value={String(viewSemester)} onValueChange={(v) => setViewSemester(v === "ALL" ? "ALL" : Number(v))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All</SelectItem>
                  {Array.from({ length: 9 }, (_, i) => i + 1).map(s => (<SelectItem key={s} value={String(s)}>{s}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <div className="flex gap-2">
                <Button variant="outline" onClick={refreshEntries}>Refresh</Button>
                <Button
                  variant="destructive"
                  disabled={viewDegree === "ALL" || viewSemester === "ALL" || viewFacultyId === "ALL"}
                  onClick={async () => {
                    if (viewDegree === "ALL" || viewSemester === "ALL" || viewFacultyId === "ALL") return
                    const res = await deleteTimetableForScope({ degreeType: viewDegree as DegreeType, semester: viewSemester as number, facultyId: viewFacultyId as string })
                    if (res.success) { toast.success("Deleted selected semester timetable"); refreshEntries() } else { toast.error(res.error?.message || "Delete failed") }
                  }}
                >
                  Delete Semester Timetable
                </Button>
              </div>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div>
            <label className="text-sm">Degree</label>
            <Select value={degreeType} onValueChange={(v) => { setDegreeType(v as DegreeType); setSemester(1); setSessionRows({}); }}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="BACHELOR">Bachelor</SelectItem>
                <SelectItem value="MASTER">Master</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm">Semester</label>
            <Select value={String(semester)} onValueChange={(v) => { setSemester(Number(v)); setSessionRows({}); }}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                {semesterOptions.map(s => (<SelectItem key={s} value={String(s)}>{s}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm">Faculty</label>
            <Select value={facultyId} onValueChange={(v) => { setFacultyId(v); setSessionRows({}); }}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                {faculties.filter(f => (f.displayName + " " + f.name).toLowerCase().includes(facultySearch.toLowerCase())).map(f => (<SelectItem key={f.id} value={f.id}>{f.displayName}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm">Search Faculty</label>
            <Input className="mt-1" value={facultySearch} onChange={(e) => setFacultySearch(e.target.value)} placeholder="Type faculty name" />
          </div>
          <div>
            <label className="text-sm">Study Days</label>
            <Input type="number" min={1} max={5} value={dayCount} onChange={(e) => updateDayCount(Number(e.target.value))} />
          </div>
        </div>

        <div className="space-y-4">
          {Array.from({ length: dayCount }, (_, idx) => (
            <div key={idx} className="border rounded p-3">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <label className="text-sm">Day</label>
                  <Select value={dayLabels[idx]} onValueChange={(v) => updateDayLabel(idx, v)}>
                    <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {DAYS.map(d => (<SelectItem key={d} value={d}>{d}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <Badge variant="outline">Session 1 & Session 2</Badge>
              </div>

              {[1,2].map(sess => (
                <div key={sess} className="mb-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-medium">Session {sess}</div>
                    <Button variant="outline" onClick={() => addRow(idx, sess as 1|2)}>+ Add Row</Button>
                  </div>
                  <div className="space-y-2">
                    {(sessionRows[idx]?.[sess === 1 ? "s1" : "s2"] || []).map((row, rIdx) => (
                      <div key={rIdx} className="grid grid-cols-1 md:grid-cols-6 gap-3">
                        <div>
                          <label className="text-sm">Course</label>
                          <Select value={row.courseId} onValueChange={(v) => updateRow(idx, sess as 1|2, rIdx, { ...row, courseId: v })}>
                            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {filteredCourses.map(c => (<SelectItem key={c.id} value={c.id}>{c.courseCode} - {c.name}</SelectItem>))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="text-sm">Hall</label>
                          <Input className="mt-1" value={row.lectureHall || ""} onChange={(e) => updateRow(idx, sess as 1|2, rIdx, { ...row, lectureHall: e.target.value })} />
                        </div>
                        <div>
                          <label className="text-sm">Start</label>
                          <Input type="time" className="mt-1" value={row.startTime || ""} onChange={(e) => updateRow(idx, sess as 1|2, rIdx, { ...row, startTime: e.target.value })} />
                        </div>
                        <div>
                          <label className="text-sm">End</label>
                          <Input type="time" className="mt-1" value={row.endTime || ""} onChange={(e) => updateRow(idx, sess as 1|2, rIdx, { ...row, endTime: e.target.value })} />
                        </div>
                        <div>
                          <label className="text-sm">Shift</label>
                          <Select
                            value={row.shift || undefined}
                            onValueChange={(v) => {
                              const sh = v as Shift
                              const times = DEFAULT_TIMES[sh][sess as 1 | 2]
                              updateRow(idx, sess as 1 | 2, rIdx, {
                                ...row,
                                shift: sh,
                                startTime: times.start,
                                endTime: times.end,
                              })
                            }}
                          >
                            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="M">Morning</SelectItem>
                              <SelectItem value="A">Afternoon</SelectItem>
                              <SelectItem value="E">Evening</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        {isBachelorUpper && (
                          <div>
                            <label className="text-sm">Department</label>
                            <div className="mt-2 text-sm text-muted-foreground">
                              {(() => {
                                const selected = filteredCourses.find(c => c.id === row.courseId)
                                return selected?.department?.name || "—"
                              })()}
                            </div>
                          </div>
                        )}
                        <div className="md:col-span-5 flex justify-end">
                          <Button variant="destructive" onClick={() => removeRow(idx, sess as 1|2, rIdx)}>Remove</Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <Button onClick={submit}>Submit</Button>
        </div>

        <div className="mt-6">
          <div className="font-semibold mb-2">Existing Entries</div>
          {entries.length === 0 ? (
            <div className="text-sm text-muted-foreground">No entries</div>
          ) : (
            <div className="space-y-4">
              {(() => {
                const order = ["Sat","Sun","Mon","Tue","Wed","Thu","Fri"]
                const byFaculty: Record<string, { faculty: any; groups: Record<string, any[]> }> = {}
                for (const e of entries) {
                  const fid = e.faculty?.id || e.facultyId
                  if (!byFaculty[fid]) byFaculty[fid] = { faculty: e.faculty, groups: {} }
                  const key = `${e.faculty?.degreeType || e.degreeType}|${e.semester}`
                  if (!byFaculty[fid].groups[key]) byFaculty[fid].groups[key] = []
                  byFaculty[fid].groups[key].push(e)
                }
                return Object.entries(byFaculty).map(([fid, fac]) => (
                  <div key={fid} className="rounded border">
                    <div className="px-3 py-2 border-b flex items-center justify-between">
                      <div className="font-medium">{fac.faculty?.displayName || "Faculty"}</div>
                    </div>
                    <div className="p-3 space-y-4">
                      {Object.entries(fac.groups).map(([k, list]) => {
                        const [deg, semStr] = k.split("|")
                        const sem = parseInt(semStr)
                        const badgeColor = deg === "MASTER" ? "default" : "secondary"
                        const map: Record<string, { 1: any[]; 2: any[] }> = {}
                        for (const d of order) map[d] = { 1: [], 2: [] }
                        for (const e of list) {
                          for (const d of e.days || []) {
                            if (!map[d]) map[d] = { 1: [], 2: [] }
                            const sess = e.session === 2 ? 2 : 1
                            map[d][sess].push(e)
                          }
                        }
                        const daysWithEntries = order.filter(d => (map[d]?.[1]?.length || map[d]?.[2]?.length))
                        const finalDays = daysWithEntries.filter(d => d !== "Fri" || (map["Fri"][1].length || map["Fri"][2].length))
                        return (
                          <div key={k} className="space-y-2">
                            <div className="flex items-center gap-2">
                              <Badge variant={badgeColor as any}>{deg === "MASTER" ? "Master" : "Bachelor"}</Badge>
                              <span className="text-sm">Semester {sem}</span>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {finalDays.map(day => (
                                <div key={`${k}-${day}`} className="border rounded p-3">
                                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2 flex-wrap">
                                    <div className="font-semibold">{day}</div>
                                    <Button
                                      variant="destructive"
                                      size="sm"
                                      onClick={async () => {
                                        const fid = fac.faculty?.id || ""
                                        if (!fid) return
                                        const res = await deleteTimetableForDay({ degreeType: deg as DegreeType, semester: sem, facultyId: fid, day })
                                        if (res.success) { toast.success(`Deleted ${day} sessions`); refreshEntries() } else { toast.error(res.error?.message || "Delete failed") }
                                      }}
                                    >
                                      Delete Day
                                    </Button>
                                  </div>
                                  <div className="space-y-3">
                                    <div>
                                      <div className="text-xs font-semibold mb-1">Session 1</div>
                                      {map[day][1].length ? (
                                        <div className="space-y-2">
                                          {(() => {
                                            const seen = new Set<string>()
                                            const unique = map[day][1].filter((e) => {
                                              const cid = e.courseId || e.course?.id
                                              if (!cid) return true
                                              if (seen.has(cid)) return false
                                              seen.add(cid)
                                              return true
                                            })
                                            return unique.map((e) => (
                                              <div key={`${e.id}-${day}-1`} className="rounded-md border p-2">
                                                <div className="text-sm font-medium">{e.course?.courseCode} - {e.course?.name}</div>
                                                <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                                                  <span>Shift:</span>
                                                  <Badge variant="outline">{e.shift === "A" ? "Afternoon" : e.shift === "E" ? "Evening" : "Morning"}</Badge>
                                                </div>
                                                <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end mt-2">
                                                  <div>
                                                    <label className="text-sm">Hall</label>
                                                    <Input className="mt-1" defaultValue={e.lectureHall} onChange={(ev) => setEditMap(m => ({ ...m, [e.id]: { ...(m[e.id]||{}), lectureHall: ev.target.value } }))} />
                                                  </div>
                                                  <div>
                                                    <label className="text-sm">Start</label>
                                                    <Input type="time" className="mt-1" defaultValue={e.startTime} onChange={(ev) => setEditMap(m => ({ ...m, [e.id]: { ...(m[e.id]||{}), startTime: ev.target.value } }))} />
                                                  </div>
                                                  <div>
                                                    <label className="text-sm">End</label>
                                                    <Input type="time" className="mt-1" defaultValue={e.endTime} onChange={(ev) => setEditMap(m => ({ ...m, [e.id]: { ...(m[e.id]||{}), endTime: ev.target.value } }))} />
                                                  </div>
                                                  <div>
                                                    <label className="text-sm">Shift</label>
                                                    <Select defaultValue={e.shift || undefined} onValueChange={(v) => setEditMap(m => ({ ...m, [e.id]: { ...(m[e.id]||{}), shift: v as Shift } }))}>
                                                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                                      <SelectContent>
                                                        <SelectItem value="M">Morning</SelectItem>
                                                        <SelectItem value="A">Afternoon</SelectItem>
                                                        <SelectItem value="E">Evening</SelectItem>
                                                      </SelectContent>
                                                    </Select>
                                                  </div>
                                                  <div className="flex gap-2">
                                                    <Button
                                                      onClick={async () => {
                                                        const data = editMap[e.id] || {}
                                                        const res = await updateTimetableEntry(e.id, data)
                                                        if (res.success) { toast.success("Updated"); setEditMap(m => { const c = { ...m }; delete c[e.id]; return c }); refreshEntries() } else { toast.error(res.error?.message || "Update failed") }
                                                      }}
                                                    >
                                                      Save
                                                    </Button>
                                                  </div>
                                                </div>
                                              </div>
                                          ))
                                          })()}
                                        </div>
                                      ) : null}
                                    </div>
                                    <div>
                                      <div className="text-xs font-semibold mb-1">Session 2</div>
                                      {map[day][2].length ? (
                                        <div className="space-y-2">
                                          {(() => {
                                            const seen = new Set<string>()
                                            const unique = map[day][2].filter((e) => {
                                              const cid = e.courseId || e.course?.id
                                              if (!cid) return true
                                              if (seen.has(cid)) return false
                                              seen.add(cid)
                                              return true
                                            })
                                            return unique.map((e) => (
                                              <div key={`${e.id}-${day}-2`} className="rounded-md border p-2">
                                                <div className="text-sm font-medium">{e.course?.courseCode} - {e.course?.name}</div>
                                                <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                                                  <span>Shift:</span>
                                                  <Badge variant="outline">{e.shift === "A" ? "Afternoon" : e.shift === "E" ? "Evening" : "Morning"}</Badge>
                                                </div>
                                                <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end mt-2">
                                                  <div>
                                                    <label className="text-sm">Hall</label>
                                                    <Input className="mt-1" defaultValue={e.lectureHall} onChange={(ev) => setEditMap(m => ({ ...m, [e.id]: { ...(m[e.id]||{}), lectureHall: ev.target.value } }))} />
                                                  </div>
                                                  <div>
                                                    <label className="text-sm">Start</label>
                                                    <Input type="time" className="mt-1" defaultValue={e.startTime} onChange={(ev) => setEditMap(m => ({ ...m, [e.id]: { ...(m[e.id]||{}), startTime: ev.target.value } }))} />
                                                  </div>
                                                  <div>
                                                    <label className="text-sm">End</label>
                                                    <Input type="time" className="mt-1" defaultValue={e.endTime} onChange={(ev) => setEditMap(m => ({ ...m, [e.id]: { ...(m[e.id]||{}), endTime: ev.target.value } }))} />
                                                  </div>
                                                  <div>
                                                    <label className="text-sm">Shift</label>
                                                    <Select defaultValue={e.shift || undefined} onValueChange={(v) => setEditMap(m => ({ ...m, [e.id]: { ...(m[e.id]||{}), shift: v as Shift } }))}>
                                                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                                      <SelectContent>
                                                        <SelectItem value="M">Morning</SelectItem>
                                                        <SelectItem value="A">Afternoon</SelectItem>
                                                        <SelectItem value="E">Evening</SelectItem>
                                                      </SelectContent>
                                                    </Select>
                                                  </div>
                                                  <div className="flex gap-2">
                                                    <Button
                                                      onClick={async () => {
                                                        const data = editMap[e.id] || {}
                                                        const res = await updateTimetableEntry(e.id, data)
                                                        if (res.success) { toast.success("Updated"); setEditMap(m => { const c = { ...m }; delete c[e.id]; return c }); refreshEntries() } else { toast.error(res.error?.message || "Update failed") }
                                                      }}
                                                    >
                                                      Save
                                                    </Button>
                                                  </div>
                                                </div>
                                              </div>
                                            ))
                                          })()}
                                        </div>
                                      ) : null}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))
              })()}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
