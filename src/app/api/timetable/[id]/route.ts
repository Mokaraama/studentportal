import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { withAuth, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { PrismaClientKnownRequestError, PrismaClientInitializationError, PrismaClientValidationError } from "@prisma/client/runtime/library"
import { $Enums } from "@prisma/client"

function normalizeTime(t: string): string {
  const s = t?.trim()
  if (!s) return s as any
  const ampm = /^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/i.exec(s)
  if (ampm) {
    let hh = parseInt(ampm[1], 10)
    const mm = ampm[2]
    const mer = ampm[3].toUpperCase()
    if (mer === "AM") {
      if (hh === 12) hh = 0
    } else {
      if (hh !== 12) hh += 12
    }
    return `${String(hh).padStart(2, "0")}:${mm}`
  }
  const iso = /^\s*\d{2}:\d{2}\s*$/.test(s)
  if (iso) return s
  return s
}

function toMinutes(t: string): number {
  const norm = normalizeTime(t)
  const [h, m] = norm.split(":").map(Number)
  return h * 60 + m
}

function semestersRange(degree: $Enums.DegreeType): { min: number; max: number } {
  return degree === "MASTER" ? { min: 1, max: 5 } : { min: 1, max: 9 }
}

export const PUT = withAuth(async (req: AuthenticatedRequest, { params }: { params: { id: string } }) => {
  try {
    const url = new URL(req.url)
    const seg = url.pathname.split("/")
    const last = seg[seg.length - 1]
    const id = (params?.id ?? last) as string
    if (!id || id === "undefined" || id === "null") {
      return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Missing timetable entry id in URL" } }, { status: 400 })
    }
    const body = await req.json()

    const entry = await prisma.timetableEntry.findUnique({ where: { id } })
    if (!entry) {
      return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Entry not found" } }, { status: 404 })
    }

    const updateData = body as Partial<{
      degreeType: $Enums.DegreeType
      semester: number
      facultyId: string
      courseId: string
      day: string
      session: number
      shift: $Enums.Shift | null
      lectureHall: string
      startTime: string
      endTime: string
      notes: string | null
    }>

    const allowedDays = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]
    if (updateData.day && !allowedDays.includes(updateData.day)) {
      return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Day must be one of Mon,Tue,Wed,Thu,Fri,Sat,Sun" } }, { status: 400 })
    }

    const cleaned: any = {}
    const assign = (k: string, v: any) => { if (v !== undefined) cleaned[k] = v }
    assign("degreeType", updateData.degreeType)
    assign("semester", updateData.semester)
    assign("facultyId", updateData.facultyId)
    assign("courseId", updateData.courseId)
    assign("day", updateData.day)
    assign("session", updateData.session)
    assign("shift", updateData.shift)
    assign("lectureHall", updateData.lectureHall)
    assign("startTime", updateData.startTime ? normalizeTime(updateData.startTime) : undefined)
    assign("endTime", updateData.endTime ? normalizeTime(updateData.endTime) : undefined)
    assign("notes", updateData.notes)

    if (updateData.degreeType || updateData.semester) {
      const degree = (updateData.degreeType ?? entry.degreeType) as $Enums.DegreeType
      const sem = (updateData.semester ?? entry.semester) as number
      const bounds = semestersRange(degree)
      if (sem < bounds.min || sem > bounds.max) {
        return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Semester invalid for degree type" } }, { status: 400 })
      }
    }

    if (cleaned.startTime || cleaned.endTime) {
      const start = toMinutes(cleaned.startTime ?? entry.startTime)
      const end = toMinutes(cleaned.endTime ?? entry.endTime)
      if (!(start < end)) {
        return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Start time must be before end time" } }, { status: 400 })
      }
    }

    if (cleaned.day === "") {
      return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Day is required" } }, { status: 400 })
    }
    if (cleaned.session !== undefined && cleaned.session !== 1 && cleaned.session !== 2) {
      return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Session must be 1 or 2" } }, { status: 400 })
    }

    // Basic hall conflict check on update
    const lectureHall = cleaned.lectureHall ?? entry.lectureHall
    const day = cleaned.day ?? entry.days[0]
    const session = cleaned.session ?? entry.session
    const start = toMinutes(cleaned.startTime ?? entry.startTime)
    const end = toMinutes(cleaned.endTime ?? entry.endTime)

    const existing = await prisma.timetableEntry.findMany({ where: { lectureHall, NOT: { id } } })
    for (const ex of existing) {
      const sameDay = ex.days.includes(day)
      if (!sameDay) continue
      if (ex.session !== session) continue
      const exStart = toMinutes(ex.startTime)
      const exEnd = toMinutes(ex.endTime)
      const overlaps = start < exEnd && exStart < end
      if (overlaps) {
        return NextResponse.json({ success: false, error: { code: "CONFLICT", message: `Conflict with existing entry in hall ${lectureHall}` } }, { status: 400 })
      }
    }

    if (Object.keys(cleaned).length === 0) {
      return NextResponse.json({ success: true, data: entry })
    }

    const updated = await prisma.timetableEntry.update({ where: { id }, data: {
      ...cleaned,
      ...(cleaned.day ? { days: [cleaned.day] } : {}),
    } })
    return NextResponse.json({ success: true, data: updated })
  } catch (err) {
    console.error("PUT /api/timetable/[id] error", err)
    if (err instanceof PrismaClientInitializationError) {
      return NextResponse.json({ success: false, error: { code: "DATABASE_UNAVAILABLE", message: "Database service unavailable" } }, { status: 503 })
    }
    const name = (err as any)?.name
    if (err instanceof PrismaClientKnownRequestError || err instanceof PrismaClientValidationError || name === "PrismaClientValidationError" || name === "PrismaClientKnownRequestError") {
      return NextResponse.json({ success: false, error: { code: "DATABASE_ERROR", message: (err as any)?.message || String(err) } }, { status: 400 })
    }
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: (err as any)?.message || "Internal server error" } }, { status: 500 })
  }
}, { roles: ["ADMIN", "SUPERADMIN"] })

export const DELETE = withAuth(async (_req: AuthenticatedRequest, { params }: { params: { id: string } }) => {
  try {
    const id = params.id
    await prisma.timetableEntry.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("DELETE /api/timetable/[id] error", err)
    if (err instanceof PrismaClientInitializationError) {
      return NextResponse.json({ success: false, error: { code: "DATABASE_UNAVAILABLE", message: "Database service unavailable" } }, { status: 503 })
    }
    if (err instanceof PrismaClientKnownRequestError) {
      if (err.code === "P2025") {
        return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Entry not found" } }, { status: 404 })
      }
      return NextResponse.json({ success: false, error: { code: "DATABASE_ERROR", message: err.message } }, { status: 400 })
    }
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } }, { status: 500 })
  }
}, { roles: ["ADMIN", "SUPERADMIN"] })
