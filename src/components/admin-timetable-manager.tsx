"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertCircle, Calendar, Plus, Trash2, Save, RefreshCw, Clock, Building, BookOpen } from "lucide-react"
import { toast } from "sonner"
import { apiClient } from "@/lib/api/client"
import { fetchTimetable, createTimetableRows, updateTimetableEntry, deleteTimetableForScope, deleteTimetableForDay } from "@/redux/slices/timetableSlice"

type DegreeType = "BACHELOR" | "MASTER"
type Shift = "M" | "A" | "E"

const DAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"]

type Faculty = { id: string; name: string; displayName: string }
type Course = { id: string; name: string; courseCode: string; semesterOffered: number; department?: { id: string; name: string } }

type SessionRow = {
  courseId?: string
  lectureHall?: string
  startTime?: string
  endTime?: string
  shift?: Shift | null
}

export function AdminTimetableManager({ restrictFacultyId }: { restrictFacultyId?: string }) {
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
  const [validationErrors, setValidationErrors] = useState<string[]>([])
  const [conflictErrors, setConflictErrors] = useState<string[]>([])
  const [viewDegree, setViewDegree] = useState<DegreeType | "ALL">("ALL")
  const [viewSemester, setViewSemester] = useState<number | "ALL">("ALL")
  const [viewFacultyId, setViewFacultyId] = useState<string | "ALL">("ALL")
  const [activeTab, setActiveTab] = useState<"create" | "view">("create")

  const semesterOptions = useMemo(() => Array.from({ length: degreeType === "MASTER" ? 5 : 9 }, (_, i) => i + 1), [degreeType])

  const loadFaculties = useCallback(async () => {
    const res = await apiClient.get<Faculty[]>(`/api/admin/faculties?degree=${degreeType}`)
    if (res.success && res.data) {
      const all = res.data as any
      const list = restrictFacultyId ? all.filter((f: Faculty) => f.id === restrictFacultyId) : all
      setFaculties(list)
      if (!list.find((f: Faculty) => f.id === facultyId)) setFacultyId(list[0]?.id || "")
    }
  }, [degreeType, restrictFacultyId, facultyId])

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
    if (errs.length) { setConflictErrors(errs); toast.error("Conflicts detected"); return }
    const vErrs: string[] = []
    if (dayCount < 1) vErrs.push("Select at least one study day")
    for (let d = 0; d < dayCount; d++) {
      for (const sess of [1, 2] as const) {
        const rows = sessionRows[d]?.[sess === 1 ? "s1" : "s2"] || []
        rows.forEach((r, idx) => {
          const hasTimes = !!r.startTime && !!r.endTime
          if (hasTimes) {
            const start = parseInt((r.startTime || "00:00").replace(":", ""))
            const end = parseInt((r.endTime || "00:00").replace(":", ""))
            if (!(start < end)) vErrs.push(`${dayLabels[d]} Session ${sess} row ${idx + 1}: start must be before end`)
          }
          const hasContent = !!r.lectureHall || hasTimes
          if (hasContent && !r.courseId) vErrs.push(`${dayLabels[d]} Session ${sess} row ${idx + 1}: select a course`)
        })
      }
    }
    if (vErrs.length) { setValidationErrors(vErrs); toast.error("Validation failed"); return }
    setValidationErrors([])
    setConflictErrors([])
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
    if (res.success) { toast.success("Timetable created"); refreshEntries(); setSessionRows({}); setActiveTab("view") } else {
      const details = (res.error as any)?.details as { index: number; message: string }[] | undefined
      if (details?.length) toast.error(details.map(d => `Row ${d.index + 1}: ${d.message}`).join("\n"))
      else toast.error(res.error?.message || "Failed")
    }
  }

  const filteredCourses = useMemo(() => courses.filter(c => c.semesterOffered === semester), [courses, semester])

  const getSemesterColor = (sem: number) => {
    const colors = [
      "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800",
      "bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800",
      "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800",
      "bg-purple-50 dark:bg-purple-950/30 border-purple-200 dark:border-purple-800",
      "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800",
      "bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800",
      "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800",
      "bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800",
      "bg-cyan-50 dark:bg-cyan-950/30 border-cyan-200 dark:border-cyan-800"
    ]
    return colors[(sem - 1) % colors.length]
  }

  const getSemesterTextColor = (sem: number) => {
    const colors = [
      "text-blue-700 dark:text-blue-300",
      "text-green-700 dark:text-green-300",
      "text-amber-700 dark:text-amber-300",
      "text-purple-700 dark:text-purple-300",
      "text-rose-700 dark:text-rose-300",
      "text-indigo-700 dark:text-indigo-300",
      "text-emerald-700 dark:text-emerald-300",
      "text-orange-700 dark:text-orange-300",
      "text-cyan-700 dark:text-cyan-300"
    ]
    return colors[(sem - 1) % colors.length]
  }

  return (
    <Card className="border-2 shadow-lg dark:border-gray-800">
      <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 border-b dark:border-gray-800">
        <CardTitle className="flex items-center gap-3 text-2xl text-gray-800 dark:text-gray-100">
          <Calendar className="h-7 w-7 text-blue-600 dark:text-blue-400" />
          Timetable Management System
        </CardTitle>
        <CardDescription className="text-gray-600 dark:text-gray-400">
          Create and manage academic schedules for different faculties and semesters
        </CardDescription>
      </CardHeader>
      <CardContent className="p-4 sm:p-6 space-y-6">
        {/* Main Tabs */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "create" | "view")} className="space-y-4">
          <TabsList className="grid grid-cols-2 w-full max-w-md">
            <TabsTrigger value="create" className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Create New Timetable
            </TabsTrigger>
            <TabsTrigger value="view" className="flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              View & Manage
            </TabsTrigger>
          </TabsList>

          {/* Create Timetable Tab */}
          <TabsContent value="create" className="space-y-6">
            <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 border-blue-200 dark:border-blue-800">
              <CardHeader>
                <CardTitle className="text-lg text-blue-800 dark:text-blue-300 flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Create New Schedule
                </CardTitle>
                <CardDescription className="text-blue-600 dark:text-blue-400">
                  Configure settings and add course sessions
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Basic Configuration */}
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide flex items-center gap-2">
                    <Building className="h-4 w-4" />
                    Basic Configuration
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="degreeType" className="text-sm font-medium">Degree Type</Label>
                      <Select value={degreeType} onValueChange={(v) => { setDegreeType(v as DegreeType); setSemester(1); setSessionRows({}); }}>
                        <SelectTrigger className="w-full bg-white dark:bg-gray-900">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="BACHELOR">Bachelor</SelectItem>
                          <SelectItem value="MASTER">Master</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="semester" className="text-sm font-medium">Semester</Label>
                      <div className="relative">
                        <Select value={String(semester)} onValueChange={(v) => { setSemester(Number(v)); setSessionRows({}); }}>
                          <SelectTrigger className={`w-full bg-white dark:bg-gray-900 ${getSemesterColor(semester)}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {semesterOptions.map(s => (
                              <SelectItem key={s} value={String(s)} className={`${getSemesterColor(s)}`}>
                                <span className={getSemesterTextColor(s)}>Semester {s}</span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Badge variant="secondary" className="absolute -top-2 -right-2 bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300">
                          S{semester}
                        </Badge>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="facultyId" className="text-sm font-medium">Faculty</Label>
                      <Select value={facultyId} onValueChange={(v) => { setFacultyId(v); setSessionRows({}); }}>
                        <SelectTrigger className="w-full bg-white dark:bg-gray-900 truncate">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="max-w-[300px]">
                          {faculties.filter(f => (f.displayName + " " + f.name).toLowerCase().includes(facultySearch.toLowerCase())).map(f => (
                            <SelectItem key={f.id} value={f.id} className="truncate">
                              <span className="truncate">{f.displayName}</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="dayCount" className="text-sm font-medium">Study Days</Label>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min={1}
                          max={5}
                          value={dayCount}
                          onChange={(e) => updateDayCount(Number(e.target.value))}
                          className="bg-white dark:bg-gray-900 w-20"
                        />
                        <Badge variant="outline" className="whitespace-nowrap">{dayCount} days</Badge>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Current Selection Display */}
                <div className="bg-white dark:bg-gray-900 p-4 rounded-lg border dark:border-gray-800 shadow-sm">
                  <div className="flex flex-wrap items-center gap-3">
                    <Badge variant="secondary" className="px-3 py-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                      {degreeType === "BACHELOR" ? "Bachelor" : "Master"}
                    </Badge>
                    <Badge className={`px-3 py-1 ${semester % 2 === 0 ? 'bg-green-500 dark:bg-green-600' : 'bg-blue-500 dark:bg-blue-600'} text-white`}>
                      Semester {semester}
                    </Badge>
                    {facultyId && (
                      <Badge variant="outline" className="px-3 py-1 border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 max-w-[200px] truncate">
                        {faculties.find(f => f.id === facultyId)?.displayName || "Faculty"}
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Validation Errors */}
                {validationErrors.length > 0 && (
                  <Alert variant="destructive" className="border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      <div className="font-semibold mb-1 text-red-700 dark:text-red-300">Validation Errors</div>
                      <ul className="list-disc list-inside space-y-1 text-sm text-red-600 dark:text-red-400">
                        {validationErrors.map((e, i) => <li key={i}>{e}</li>)}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}

                {conflictErrors.length > 0 && (
                  <Alert variant="destructive" className="border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      <div className="font-semibold mb-1 text-amber-800 dark:text-amber-300">Schedule Conflicts</div>
                      <ul className="list-disc list-inside space-y-1 text-sm text-amber-700 dark:text-amber-400">
                        {conflictErrors.map((e, i) => <li key={i}>{e}</li>)}
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}

                {/* Days and Sessions Grid */}
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      Course Sessions
                    </h3>
                    <Badge variant="outline" className="self-start sm:self-auto">
                      {Object.values(sessionRows).reduce((acc, day) => acc + (day?.s1?.length || 0) + (day?.s2?.length || 0), 0)} total sessions
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 gap-6">
                    {Array.from({ length: dayCount }, (_, idx) => (
                      <Card key={idx} className="border-2 shadow-sm dark:border-gray-800">
                        <CardHeader className="bg-gray-50 dark:bg-gray-900 py-3">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="flex items-center gap-2">
                                <Label className="text-sm font-medium whitespace-nowrap">Day {idx + 1}:</Label>
                                <Select value={dayLabels[idx]} onValueChange={(v) => updateDayLabel(idx, v)}>
                                  <SelectTrigger className="w-32 bg-white dark:bg-gray-800">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {DAYS.map(d => (
                                      <SelectItem key={d} value={d}>{d}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                              <Badge variant="secondary" className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                                {dayLabels[idx]}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">Session 1</Badge>
                              <Badge variant="outline" className="bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300">Session 2</Badge>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent className="pt-4">
                          {[1, 2].map(sess => (
                            <div key={sess} className="mb-6 last:mb-0">
                              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                                <div className="flex items-center gap-2">
                                  <Badge className={sess === 1 ? "bg-blue-500 dark:bg-blue-600" : "bg-green-500 dark:bg-green-600"}>
                                    Session {sess}
                                  </Badge>
                                  <span className="text-sm text-gray-500 dark:text-gray-400">
                                    {(sessionRows[idx]?.[sess === 1 ? "s1" : "s2"] || []).length} classes
                                  </span>
                                </div>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => addRow(idx, sess as 1 | 2)}
                                  className="flex items-center gap-2 self-start sm:self-auto"
                                >
                                  <Plus className="h-4 w-4" />
                                  Add Class
                                </Button>
                              </div>

                              <div className="space-y-3">
                                {(sessionRows[idx]?.[sess === 1 ? "s1" : "s2"] || []).map((row, rIdx) => (
                                  <div
                                    key={rIdx}
                                    className="grid grid-cols-1 md:grid-cols-6 gap-4 p-4 bg-white dark:bg-gray-900 border dark:border-gray-800 rounded-lg hover:shadow-sm transition-shadow"
                                  >
                                    <div className="space-y-2 md:col-span-2">
                                      <Label className="text-xs font-medium text-gray-500 dark:text-gray-400">Course</Label>
                                      <Select
                                        value={row.courseId}
                                        onValueChange={(v) => updateRow(idx, sess as 1 | 2, rIdx, { ...row, courseId: v })}
                                      >
                                        <SelectTrigger className="w-full bg-gray-50 dark:bg-gray-800">
                                          <SelectValue placeholder="Select course" />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {filteredCourses.map(c => (
                                            <SelectItem key={c.id} value={c.id}>
                                              <div className="flex flex-col">
                                                <span className="font-medium">{c.courseCode}</span>
                                                <span className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[200px]">
                                                  {c.name}
                                                </span>
                                              </div>
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    </div>

                                    <div className="space-y-2">
                                      <Label className="text-xs font-medium text-gray-500 dark:text-gray-400">Lecture Hall</Label>
                                      <Input
                                        value={row.lectureHall || ""}
                                        onChange={(e) => updateRow(idx, sess as 1 | 2, rIdx, { ...row, lectureHall: e.target.value })}
                                        placeholder="e.g., Room 101"
                                        className="bg-gray-50 dark:bg-gray-800"
                                      />
                                    </div>

                                    <div className="space-y-2">
                                      <Label className="text-xs font-medium text-gray-500 dark:text-gray-400">Start Time</Label>
                                      <Input
                                        type="time"
                                        value={row.startTime || ""}
                                        onChange={(e) => updateRow(idx, sess as 1 | 2, rIdx, { ...row, startTime: e.target.value })}
                                        className="bg-gray-50 dark:bg-gray-800"
                                      />
                                    </div>

                                    <div className="space-y-2">
                                      <Label className="text-xs font-medium text-gray-500 dark:text-gray-400">End Time</Label>
                                      <Input
                                        type="time"
                                        value={row.endTime || ""}
                                        onChange={(e) => updateRow(idx, sess as 1 | 2, rIdx, { ...row, endTime: e.target.value })}
                                        className="bg-gray-50 dark:bg-gray-800"
                                      />
                                    </div>

                                    <div className="space-y-2">
                                      <Label className="text-xs font-medium text-gray-500 dark:text-gray-400">Shift</Label>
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
                                        <SelectTrigger className="w-full bg-gray-50 dark:bg-gray-800">
                                          <SelectValue placeholder="Select shift" />
                                        </SelectTrigger>
                                        <SelectContent>
                                          <SelectItem value="M" className="flex items-center gap-2">
                                            <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                                            Morning
                                          </SelectItem>
                                          <SelectItem value="A" className="flex items-center gap-2">
                                            <div className="w-2 h-2 rounded-full bg-amber-500"></div>
                                            Afternoon
                                          </SelectItem>
                                          <SelectItem value="E" className="flex items-center gap-2">
                                            <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                                            Evening
                                          </SelectItem>
                                        </SelectContent>
                                      </Select>
                                    </div>

                                    <div className="flex items-end justify-between md:col-span-6 lg:col-span-1">
                                      <Button
                                        variant="destructive"
                                        size="sm"
                                        onClick={() => removeRow(idx, sess as 1 | 2, rIdx)}
                                        className="flex items-center gap-2"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                        Remove
                                      </Button>
                                    </div>

                                    {isBachelorUpper && row.courseId && (
                                      <div className="md:col-span-6 pt-2 border-t dark:border-gray-800">
                                        <Label className="text-xs font-medium text-gray-500 dark:text-gray-400">Department</Label>
                                        <div className="text-sm text-gray-700 dark:text-gray-300 mt-1">
                                          {filteredCourses.find(c => c.id === row.courseId)?.department?.name || "—"}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>

                {/* Submit Button */}
                <div className="flex justify-end pt-4">
                  <Button
                    onClick={submit}
                    size="lg"
                    className="px-8 flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 dark:from-blue-700 dark:to-indigo-700"
                  >
                    <Save className="h-5 w-5" />
                    Create Timetable
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* View & Manage Tab */}
          <TabsContent value="view" className="space-y-6">
            <Card className="bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-950/20 dark:to-green-950/20 border-emerald-200 dark:border-emerald-800">
              <CardHeader>
                <CardTitle className="text-lg text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                  <BookOpen className="h-5 w-5" />
                  View & Manage Existing Schedules
                </CardTitle>
                <CardDescription className="text-emerald-600 dark:text-emerald-400">
                  Browse, edit, and delete existing timetable entries
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Filters */}
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide flex items-center gap-2">
                    <RefreshCw className="h-4 w-4" />
                    Filter Timetables
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Degree Type</Label>
                      <Select value={viewDegree} onValueChange={(v) => setViewDegree(v as any)}>
                        <SelectTrigger className="bg-white dark:bg-gray-900">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">All Degrees</SelectItem>
                          <SelectItem value="BACHELOR">Bachelor</SelectItem>
                          <SelectItem value="MASTER">Master</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Faculty</Label>
                      <Select value={viewFacultyId} onValueChange={(v) => setViewFacultyId(v as any)}>
                        <SelectTrigger className="bg-white dark:bg-gray-900 truncate">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="max-w-[300px]">
                          <SelectItem value="ALL" className="truncate">All Faculties</SelectItem>
                          {faculties.map(f => (
                            <SelectItem key={f.id} value={f.id} className="truncate">
                              <span className="truncate">{f.displayName}</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Semester</Label>
                      <Select value={String(viewSemester)} onValueChange={(v) => setViewSemester(v === "ALL" ? "ALL" : Number(v))}>
                        <SelectTrigger className="bg-white dark:bg-gray-900">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">All Semesters</SelectItem>
                          {Array.from({ length: 9 }, (_, i) => i + 1).map(s => (
                            <SelectItem key={s} value={String(s)} className={`${getSemesterColor(s)}`}>
                              <span className={getSemesterTextColor(s)}>Semester {s}</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex flex-col sm:flex-row items-end gap-2">
                      <Button
                        variant="outline"
                        onClick={refreshEntries}
                        className="flex items-center gap-2 flex-1"
                      >
                        <RefreshCw className="h-4 w-4" />
                        Refresh
                      </Button>
                      <Button
                        variant="destructive"
                        disabled={viewDegree === "ALL" || viewSemester === "ALL" || viewFacultyId === "ALL"}
                        onClick={async () => {
                          if (viewDegree === "ALL" || viewSemester === "ALL" || viewFacultyId === "ALL") return
                          const res = await deleteTimetableForScope({
                            degreeType: viewDegree as DegreeType,
                            semester: viewSemester as number,
                            facultyId: viewFacultyId as string
                          })
                          if (res.success) {
                            toast.success("Deleted selected semester timetable")
                            refreshEntries()
                          } else {
                            toast.error(res.error?.message || "Delete failed")
                          }
                        }}
                        className="flex items-center gap-2 flex-1"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete Semester
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Existing Entries */}
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                      Existing Timetable Entries
                    </h3>
                    <Badge variant="outline" className="self-start sm:self-auto">
                      {entries.length} entries found
                    </Badge>
                  </div>

                  {entries.length === 0 ? (
                    <div className="text-center py-12 bg-white dark:bg-gray-900 border dark:border-gray-800 rounded-lg">
                      <BookOpen className="h-12 w-12 text-gray-300 dark:text-gray-700 mx-auto mb-4" />
                      <p className="text-gray-500 dark:text-gray-400">No timetable entries found for the selected filters.</p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {(() => {
                        const order = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"]
                        const byFaculty: Record<string, { faculty: any; groups: Record<string, any[]> }> = {}
                        for (const e of entries) {
                          const fid = e.faculty?.id || e.facultyId
                          if (!byFaculty[fid]) byFaculty[fid] = { faculty: e.faculty, groups: {} }
                          const key = `${e.faculty?.degreeType || e.degreeType}|${e.semester}`
                          if (!byFaculty[fid].groups[key]) byFaculty[fid].groups[key] = []
                          byFaculty[fid].groups[key].push(e)
                        }
                        return Object.entries(byFaculty).map(([fid, fac]) => (
                          <Card key={fid} className="border-2 shadow-sm dark:border-gray-800">
                            <div className="px-4 sm:px-6 py-4 border-b dark:border-gray-800 bg-gray-50 dark:bg-gray-900">
                              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                <div className="flex items-center gap-3">
                                  <Building className="h-5 w-5 text-gray-500 dark:text-gray-400" />
                                  <h4 className="font-semibold text-lg text-gray-800 dark:text-gray-200 truncate">
                                    {fac.faculty?.displayName || "Faculty"}
                                  </h4>
                                </div>
                              </div>
                            </div>
                            <div className="p-4 sm:p-6 space-y-6">
                              {Object.entries(fac.groups).map(([k, list]) => {
                                const [deg, semStr] = k.split("|")
                                const sem = parseInt(semStr)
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
                                  <div key={k} className="space-y-4">
                                    <div className="flex flex-wrap items-center gap-3">
                                      <Badge variant={deg === "MASTER" ? "default" : "secondary"} className="px-3 py-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                                        {deg === "MASTER" ? "Master" : "Bachelor"}
                                      </Badge>
                                      <Badge className={`px-3 py-1 ${getSemesterColor(sem)}`}>
                                        <span className={getSemesterTextColor(sem)}>Semester {sem}</span>
                                      </Badge>
                                      <span className="text-sm text-gray-500 dark:text-gray-400">
                                        {list.length} scheduled classes
                                      </span>
                                    </div>

                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                      {finalDays.map(day => (
                                        <Card key={`${k}-${day}`} className="border shadow-sm dark:border-gray-800">
                                          <div className="p-4">
                                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4 flex-wrap">
                                              <div className="flex flex-wrap items-center gap-2">
                                                <Badge variant="outline" className="bg-white dark:bg-gray-900">
                                                  {day}
                                                </Badge>
                                                <Badge variant="secondary" className="bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">
                                                  Session 1: {map[day][1].length}
                                                </Badge>
                                                <Badge variant="secondary" className="bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300">
                                                  Session 2: {map[day][2].length}
                                                </Badge>
                                              </div>
                                              <Button
                                                variant="destructive"
                                                size="sm"
                                                onClick={async () => {
                                                  const fid = fac.faculty?.id || ""
                                                  if (!fid) return
                                                  const res = await deleteTimetableForDay({
                                                    degreeType: deg as DegreeType,
                                                    semester: sem,
                                                    facultyId: fid,
                                                    day
                                                  })
                                                  if (res.success) {
                                                    toast.success(`Deleted ${day} sessions`)
                                                    refreshEntries()
                                                  } else {
                                                    toast.error(res.error?.message || "Delete failed")
                                                  }
                                                }}
                                                className="flex items-center gap-2 self-start sm:self-auto"
                                              >
                                                <Trash2 className="h-4 w-4" />
                                                Delete Day
                                              </Button>
                                            </div>

                                            <div className="space-y-4">
                                              <div>
                                                <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">Session 1</div>
                                                {map[day][1].length ? (
                                                  <div className="space-y-3">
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
                                                        <Card key={`${e.id}-${day}-1`} className="border bg-white dark:bg-gray-900 dark:border-gray-800">
                                                          <div className="p-3">
                                                            <div className="space-y-3">
                                                              <div>
                                                                <div className="font-medium text-sm text-gray-800 dark:text-gray-200">{e.course?.courseCode} - {e.course?.name}</div>
                                                                <div className="flex flex-wrap items-center gap-2 mt-1">
                                                                  <Badge variant="outline" className="text-xs bg-gray-100 dark:bg-gray-800">
                                                                    {e.shift === "A" ? "Afternoon" : e.shift === "E" ? "Evening" : "Morning"}
                                                                  </Badge>
                                                                  <span className="text-xs text-gray-500 dark:text-gray-400">
                                                                    {e.startTime} - {e.endTime}
                                                                  </span>
                                                                </div>
                                                              </div>
                                                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                                <div className="space-y-2">
                                                                  <Label className="text-xs">Lecture Hall</Label>
                                                                  <Input
                                                                    defaultValue={e.lectureHall}
                                                                    onChange={(ev) => setEditMap(m => ({ ...m, [e.id]: { ...(m[e.id] || {}), lectureHall: ev.target.value } }))}
                                                                    className="text-sm bg-gray-50 dark:bg-gray-800"
                                                                  />
                                                                </div>
                                                                <div className="space-y-2">
                                                                  <Label className="text-xs">Shift</Label>
                                                                  <Select
                                                                    defaultValue={e.shift || undefined}
                                                                    onValueChange={(v) => setEditMap(m => ({ ...m, [e.id]: { ...(m[e.id] || {}), shift: v as Shift } }))}
                                                                  >
                                                                    <SelectTrigger className="text-sm bg-gray-50 dark:bg-gray-800">
                                                                      <SelectValue />
                                                                    </SelectTrigger>
                                                                    <SelectContent>
                                                                      <SelectItem value="M">Morning</SelectItem>
                                                                      <SelectItem value="A">Afternoon</SelectItem>
                                                                      <SelectItem value="E">Evening</SelectItem>
                                                                    </SelectContent>
                                                                  </Select>
                                                                </div>
                                                              </div>
                                                              <Button
                                                                size="sm"
                                                                onClick={async () => {
                                                                  const data = editMap[e.id] || {}
                                                                  const res = await updateTimetableEntry(e.id, data)
                                                                  if (res.success) {
                                                                    toast.success("Updated")
                                                                    setEditMap(m => { const c = { ...m }; delete c[e.id]; return c })
                                                                    refreshEntries()
                                                                  } else {
                                                                    toast.error(res.error?.message || "Update failed")
                                                                  }
                                                                }}
                                                                className="w-full flex items-center gap-2"
                                                              >
                                                                <Save className="h-4 w-4" />
                                                                Save Changes
                                                              </Button>
                                                            </div>
                                                          </div>
                                                        </Card>
                                                      ))
                                                    })()}
                                                  </div>
                                                ) : (
                                                  <div className="text-sm text-gray-400 dark:text-gray-600 text-center py-3 bg-gray-50 dark:bg-gray-900 rounded">
                                                    No classes scheduled
                                                  </div>
                                                )}
                                              </div>

                                              <Separator className="dark:bg-gray-800" />

                                              <div>
                                                <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">Session 2</div>
                                                {map[day][2].length ? (
                                                  <div className="space-y-3">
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
                                                        <Card key={`${e.id}-${day}-2`} className="border bg-white dark:bg-gray-900 dark:border-gray-800">
                                                          <div className="p-3">
                                                            <div className="space-y-3">
                                                              <div>
                                                                <div className="font-medium text-sm text-gray-800 dark:text-gray-200">{e.course?.courseCode} - {e.course?.name}</div>
                                                                <div className="flex flex-wrap items-center gap-2 mt-1">
                                                                  <Badge variant="outline" className="text-xs bg-gray-100 dark:bg-gray-800">
                                                                    {e.shift === "A" ? "Afternoon" : e.shift === "E" ? "Evening" : "Morning"}
                                                                  </Badge>
                                                                  <span className="text-xs text-gray-500 dark:text-gray-400">
                                                                    {e.startTime} - {e.endTime}
                                                                  </span>
                                                                </div>
                                                              </div>
                                                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                                <div className="space-y-2">
                                                                  <Label className="text-xs">Lecture Hall</Label>
                                                                  <Input
                                                                    defaultValue={e.lectureHall}
                                                                    onChange={(ev) => setEditMap(m => ({ ...m, [e.id]: { ...(m[e.id] || {}), lectureHall: ev.target.value } }))}
                                                                    className="text-sm bg-gray-50 dark:bg-gray-800"
                                                                  />
                                                                </div>
                                                                <div className="space-y-2">
                                                                  <Label className="text-xs">Shift</Label>
                                                                  <Select
                                                                    defaultValue={e.shift || undefined}
                                                                    onValueChange={(v) => setEditMap(m => ({ ...m, [e.id]: { ...(m[e.id] || {}), shift: v as Shift } }))}
                                                                  >
                                                                    <SelectTrigger className="text-sm bg-gray-50 dark:bg-gray-800">
                                                                      <SelectValue />
                                                                    </SelectTrigger>
                                                                    <SelectContent>
                                                                      <SelectItem value="M">Morning</SelectItem>
                                                                      <SelectItem value="A">Afternoon</SelectItem>
                                                                      <SelectItem value="E">Evening</SelectItem>
                                                                    </SelectContent>
                                                                  </Select>
                                                                </div>
                                                              </div>
                                                              <Button
                                                                size="sm"
                                                                onClick={async () => {
                                                                  const data = editMap[e.id] || {}
                                                                  const res = await updateTimetableEntry(e.id, data)
                                                                  if (res.success) {
                                                                    toast.success("Updated")
                                                                    setEditMap(m => { const c = { ...m }; delete c[e.id]; return c })
                                                                    refreshEntries()
                                                                  } else {
                                                                    toast.error(res.error?.message || "Update failed")
                                                                  }
                                                                }}
                                                                className="w-full flex items-center gap-2"
                                                              >
                                                                <Save className="h-4 w-4" />
                                                                Save Changes
                                                              </Button>
                                                            </div>
                                                          </div>
                                                        </Card>
                                                      ))
                                                    })()}
                                                  </div>
                                                ) : (
                                                  <div className="text-sm text-gray-400 dark:text-gray-600 text-center py-3 bg-gray-50 dark:bg-gray-900 rounded">
                                                    No classes scheduled
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                        </Card>
                                      ))}
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </Card>
                        ))
                      })()}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}