"use client"

import { useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CalendarDays, Clock, School } from "lucide-react"
import { apiClient } from "@/lib/api/client"

type Entry = {
  id: string
  days: string[]
  startTime: string
  endTime: string
  lectureHall: string
  shift?: "M" | "A" | "E" | null
  session: number
  course: { courseCode: string; name: string }
  faculty?: { displayName?: string; degreeType: "BACHELOR" | "MASTER" }
}

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

export function StudentTimeTableViewer() {
  const [entries, setEntries] = useState<Entry[]>([])
  const [loading, setLoading] = useState(true)
  const [headerFaculty, setHeaderFaculty] = useState<string>("")
  const [headerDegree, setHeaderDegree] = useState<"BACHELOR" | "MASTER" | "">("")
  const [headerSemester, setHeaderSemester] = useState<number | null>(null)

  useEffect(() => {
    ;(async () => {
      const res = await apiClient.get<Entry[]>("/api/timetable")
      if (res.success && res.data) setEntries(res.data as any)
      const prof = await apiClient.get<any>("/api/student/profile")
      if (prof.success && prof.data) {
        setHeaderFaculty(prof.data.faculty || "")
        setHeaderSemester(prof.data.currentSemester || null)
      }
      setLoading(false)
    })()
  }, [])

  const byDay = useMemo(() => {
    const map: Record<string, { 1: Entry[]; 2: Entry[] }> = {}
    for (const d of WEEK) map[d] = { 1: [], 2: [] }
    for (const e of entries) {
      for (const d of e.days) {
        if (!map[d]) map[d] = { 1: [], 2: [] }
        const sess = e.session === 2 ? 2 : 1
        map[d][sess].push(e)
      }
    }
    for (const d of WEEK) {
      map[d][1].sort((a, b) => a.startTime.localeCompare(b.startTime))
      map[d][2].sort((a, b) => a.startTime.localeCompare(b.startTime))
    }
    return map
  }, [entries])

  if (loading) {
    return (
      <Card>
        <CardHeader><CardTitle>Timetable</CardTitle></CardHeader>
        <CardContent>Loading timetable...</CardContent>
      </Card>
    )
  }

  if (entries.length === 0) {
    return (
      <Card>
        <CardHeader><CardTitle>Timetable</CardTitle></CardHeader>
        <CardContent>No timetable available for your semester yet.</CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><CalendarDays className="h-5 w-5" /> Weekly Timetable</CardTitle>
        <div className="mt-2 text-sm text-muted-foreground">
          {(() => {
            const deg = entries[0]?.faculty?.degreeType === "MASTER" ? "Master" : "Bachelor"
            const fac = headerFaculty || entries[0]?.faculty?.displayName || ""
            const sem = headerSemester ? `Semester ${headerSemester}` : ""
            if (fac || deg || sem) return `${fac}${fac && (deg || sem) ? " • " : ""}${deg}${deg && sem ? " • " : ""}${sem}`
            return ""
          })()}
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {WEEK.map(day => (
            <div key={day} className="border rounded-lg p-3">
              <div className="font-semibold mb-2">{day}</div>
              <div className="space-y-3">
                <div>
                  <div className="text-xs font-semibold mb-1">Session 1</div>
                  {byDay[day] && byDay[day][1].length ? (
                    <div className="space-y-2">
                      {byDay[day][1].map(e => (
                        <div key={`${e.id}-${day}-1`} className="rounded-md border p-2">
                          <div className="text-sm font-medium">{e.course.courseCode} - {e.course.name}</div>
                          <div className="text-xs text-muted-foreground flex items-center gap-2 mt-1">
                            <Clock className="h-3 w-3" />{e.startTime} - {e.endTime}
                            <Badge variant="outline">Hall {e.lectureHall}</Badge>
                            {e.shift ? (
                              <Badge variant="outline">{e.shift === "M" ? "Morning" : e.shift === "A" ? "Afternoon" : "Evening"}</Badge>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">No lectures</div>
                  )}
                </div>
                <div>
                  <div className="text-xs font-semibold mb-1">Session 2</div>
                  {byDay[day] && byDay[day][2].length ? (
                    <div className="space-y-2">
                      {byDay[day][2].map(e => (
                        <div key={`${e.id}-${day}-2`} className="rounded-md border p-2">
                          <div className="text-sm font-medium">{e.course.courseCode} - {e.course.name}</div>
                          <div className="text-xs text-muted-foreground flex items-center gap-2 mt-1">
                            <Clock className="h-3 w-3" />{e.startTime} - {e.endTime}
                            <Badge variant="outline">Hall {e.lectureHall}</Badge>
                            {e.shift ? (
                              <Badge variant="outline">{e.shift === "M" ? "Morning" : e.shift === "A" ? "Afternoon" : "Evening"}</Badge>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">No lectures</div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
