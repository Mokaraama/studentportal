import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { withAuth, verifyToken, type AuthenticatedRequest } from "@/lib/auth/middleware"
import { $Enums } from "@prisma/client"
import { PrismaClientKnownRequestError, PrismaClientInitializationError } from "@prisma/client/runtime/library"

type CreateRow = {
  degreeType: $Enums.DegreeType
  semester: number
  facultyId: string
  courseId: string
  day: string
  session: number
  shift?: $Enums.Shift | null
  lectureHall: string
  startTime: string
  endTime: string
  notes?: string | null
}

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number)
  return h * 60 + m
}

function semestersRange(degree: $Enums.DegreeType): { min: number; max: number } {
  return degree === "MASTER" ? { min: 1, max: 5 } : { min: 1, max: 9 }
}

async function validateAndDetectConflicts(rows: CreateRow[]) {
  const errors: { index: number; message: string }[] = []

  // Preload faculties and courses for existence validation
  const facultyIds = Array.from(new Set(rows.map(r => r.facultyId)))
  const courseIds = Array.from(new Set(rows.map(r => r.courseId)))

  const [faculties, courses] = await Promise.all([
    prisma.faculty.findMany({ where: { id: { in: facultyIds } }, select: { id: true, degreeType: true } }),
    prisma.course.findMany({ where: { id: { in: courseIds } }, select: { id: true, semesterOffered: true, facultyId: true } }),
  ])

  const facultyMap = new Map(faculties.map(f => [f.id, f]))
  const courseMap = new Map(courses.map(c => [c.id, c]))

  // Fetch existing entries that could conflict per hall
  const halls = Array.from(new Set(rows.map(r => r.lectureHall)))
  const existingByHall = new Map<string, Awaited<ReturnType<typeof prisma.timetableEntry.findMany>>>()
  for (const hall of halls) {
    const existing = await prisma.timetableEntry.findMany({ where: { lectureHall: hall } })
    existingByHall.set(hall, existing)
  }

  rows.forEach((row, index) => {
    const bounds = semestersRange(row.degreeType)
    if (row.semester < bounds.min || row.semester > bounds.max) {
      errors.push({ index, message: `Semester ${row.semester} invalid for ${row.degreeType}` })
    }

    const start = toMinutes(row.startTime)
    const end = toMinutes(row.endTime)
    if (!(start < end)) {
      errors.push({ index, message: `Start time must be before end time` })
    }

    if (!row.day) {
      errors.push({ index, message: `Day is required` })
    }
    if (row.session !== 1 && row.session !== 2) {
      errors.push({ index, message: `Session must be 1 or 2` })
    }

    const fac = facultyMap.get(row.facultyId)
    if (!fac) {
      errors.push({ index, message: `Faculty does not exist` })
    } else if (fac.degreeType !== row.degreeType) {
      errors.push({ index, message: `Faculty degree type mismatch` })
    }

    const course = courseMap.get(row.courseId)
    if (!course) {
      errors.push({ index, message: `Course does not exist` })
    } else if (course.facultyId !== row.facultyId) {
      errors.push({ index, message: `Course does not belong to selected faculty` })
    }

    // Conflict detection: same hall, same day, same session, overlapping time
    const existing = existingByHall.get(row.lectureHall) || []
    for (const ex of existing) {
      const overlapDay = ex.days.includes(row.day)
      if (!overlapDay) continue
      if (ex.session !== row.session) continue
      const exStart = toMinutes(ex.startTime)
      const exEnd = toMinutes(ex.endTime)
      const overlaps = start < exEnd && exStart < end
      if (overlaps) {
        errors.push({ index, message: `Conflict: ${row.day} Session ${row.session} in ${row.lectureHall}` })
        break
      }
    }
  })

  return errors
}

export async function GET(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user) {
      return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const degree = searchParams.get("degreeType") as $Enums.DegreeType | null
    const semesterStr = searchParams.get("semester")
    const facultyId = searchParams.get("facultyId")

    let targetDegree = degree
    let targetSemester = semesterStr ? parseInt(semesterStr) : undefined
    let targetFacultyId = facultyId || undefined

    if (user.role === "STUDENT") {
      const student = await prisma.student.findUnique({ where: { id: user.id } })
      if (!student) {
        return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Student not found" } }, { status: 404 })
      }
      targetDegree = student.degreeType as $Enums.DegreeType
      targetSemester = student.currentSemester
      targetFacultyId = student.facultyId
    }

    const where: Record<string, unknown> = {}
    if (targetDegree) where["degreeType"] = targetDegree
    if (typeof targetSemester === "number") where["semester"] = targetSemester
    if (targetFacultyId) where["facultyId"] = targetFacultyId

    const entries = await prisma.timetableEntry.findMany({
      where: Object.keys(where).length ? (where as any) : undefined,
      include: {
        course: { select: { id: true, courseCode: true, name: true, credits: true } },
        faculty: { select: { id: true, name: true, displayName: true, degreeType: true } },
      },
      orderBy: [{ lectureHall: "asc" }, { startTime: "asc" }],
    })

    return NextResponse.json({ success: true, data: entries })
  } catch (err) {
    console.error("GET /api/timetable error", err)
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } }, { status: 500 })
  }
}

export const POST = withAuth(async (req: AuthenticatedRequest) => {
  try {
    const body = (await req.json()) as { rows: CreateRow[] }
    const rows = Array.isArray(body.rows) ? body.rows : []

    if (rows.length === 0) {
      return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "No rows provided" } }, { status: 400 })
    }

    const errors = await validateAndDetectConflicts(rows)
    if (errors.length > 0) {
      return NextResponse.json({ success: false, error: { code: "CONFLICT", message: "Validation failed", details: errors } }, { status: 400 })
    }

    await prisma.timetableEntry.createMany({ data: rows.map(r => ({
      degreeType: r.degreeType,
      semester: r.semester,
      facultyId: r.facultyId,
      courseId: r.courseId,
      days: [r.day],
      session: r.session,
      shift: r.shift ?? null,
      lectureHall: r.lectureHall,
      startTime: r.startTime,
      endTime: r.endTime,
      notes: r.notes ?? null,
    })) })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("POST /api/timetable error", err)
    if (err instanceof PrismaClientInitializationError) {
      return NextResponse.json(
        { success: false, error: { code: "DATABASE_UNAVAILABLE", message: "Database service unavailable" } },
        { status: 503 },
      )
    }
    if (err instanceof PrismaClientKnownRequestError) {
      return NextResponse.json(
        { success: false, error: { code: "DATABASE_ERROR", message: err.message } },
        { status: 400 },
      )
    }
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } }, { status: 500 })
  }
} , { roles: ["ADMIN", "SUPERADMIN"] })

export const DELETE = withAuth(async (req: AuthenticatedRequest) => {
  try {
    const { searchParams } = new URL(req.url)
    const degreeType = searchParams.get("degreeType") as $Enums.DegreeType | null
    const semesterStr = searchParams.get("semester")
    const facultyId = searchParams.get("facultyId")
    const day = searchParams.get("day")

    if (!degreeType || !semesterStr || !facultyId) {
      return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "degreeType, semester, and facultyId are required" } }, { status: 400 })
    }

    const semester = parseInt(semesterStr)
    const bounds = semestersRange(degreeType)
    if (!Number.isFinite(semester) || semester < bounds.min || semester > bounds.max) {
      return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Invalid semester for degreeType" } }, { status: 400 })
    }

    const where: any = { degreeType, semester, facultyId }
    if (day) where.days = { has: day }
    const result = await prisma.timetableEntry.deleteMany({ where })
    return NextResponse.json({ success: true, data: { deletedCount: result.count } })
  } catch (err) {
    console.error("DELETE /api/timetable error", err)
    if (err instanceof PrismaClientInitializationError) {
      return NextResponse.json({ success: false, error: { code: "DATABASE_UNAVAILABLE", message: "Database service unavailable" } }, { status: 503 })
    }
    if (err instanceof PrismaClientKnownRequestError) {
      return NextResponse.json({ success: false, error: { code: "DATABASE_ERROR", message: err.message } }, { status: 400 })
    }
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } }, { status: 500 })
  }
}, { roles: ["ADMIN", "SUPERADMIN"] })
