import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"
import { $Enums } from "@prisma/client"
import { hashPassword } from "@/lib/auth/password"
import { PrismaClientKnownRequestError, PrismaClientInitializationError } from "@prisma/client/runtime/library"

function shiftLetter(shift: $Enums.Shift) {
  if (shift === "M") return "M"
  if (shift === "E") return "E"
  return "A"
}

async function generateStudentCode(
  facultyId: string,
  yearTwoDigit: number,
  degreeType: $Enums.DegreeType,
  shift: $Enums.Shift
) {
  const seq = await prisma.studentCodeSequence.upsert({
    where: { year_degreeType: { year: yearTwoDigit, degreeType: degreeType } },
    update: { nextNumber: { increment: 1 } },
    create: { year: yearTwoDigit, degreeType: degreeType, nextNumber: 1 },
    select: { nextNumber: true },
  })
  const num = seq.nextNumber
  const padded = String(num).padStart(3, "0")
  const fac = await prisma.faculty.findUnique({ where: { id: facultyId }, select: { name: true, displayName: true } })
  const source = fac?.displayName || fac?.name || "FAC"
  const abbrev = generateShortCode(source)
  return `${abbrev}/${yearTwoDigit}/${shiftLetter(shift)}${padded}`
}

function generateShortCode(name: string): string {
  const stop = new Set(["of", "and", "the", "in", "on", "&", "for"])
  return name
    .replace(/&/g, " and ")
    .toLowerCase()
    .split(/[^a-zA-Z]+/)
    .filter((w) => w && !stop.has(w))
    .map((w) => w[0].toUpperCase())
    .join("") || "FAC"
}

export async function GET(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } }, { status: 401 })
    }

    const students = await prisma.student.findMany({
      select: {
        id: true,
        studentCode: true,
        name: true,
        facultyId: true,
        faculty: { select: { id: true, name: true, displayName: true } },
        departmentId: true,
        degreeType: true,
        year: true,
        shift: true,
        currentSemester: true,
        isActive: true,
        isScholarship: true,
        user: { select: { phone: true } }
      },
      orderBy: { createdAt: "desc" }
    })

    // Map the results to include the phone at the root level
    const studentsWithPhone = students.map(s => ({
      studentCode: s.studentCode,
      name: s.name,
      phone: s.user?.phone || null,
      faculty: s.faculty?.displayName || s.faculty?.name || "",
      facultyId: s.facultyId,
      degreeType: s.degreeType,
      departmentId: s.departmentId || undefined,
      year: s.year,
      shift: s.shift,
      currentSemester: s.currentSemester,
      isActive: s.isActive,
      isScholarship: s.isScholarship,
    }))

    return NextResponse.json({ success: true, data: studentsWithPhone })
  } catch (error: any) {
    console.error("GET /api/admin/students error:", error)
    if (error instanceof PrismaClientInitializationError) {
      return NextResponse.json({ success: false, error: { code: "DATABASE_UNAVAILABLE", message: "Database service unavailable" } }, { status: 503 })
    }
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to fetch students" } }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await verifyToken(request)
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return NextResponse.json({ success: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } }, { status: 401 })
    }

    const body = await request.json()
    const {
      name,
      phone,
      facultyId,
      departmentId,
      year,
      shift,
      currentSemester,
      isScholarship,
      degreeType,
    } = body as {
      name: string
      phone?: string
      facultyId: string
      departmentId?: string
      year: number
      shift: $Enums.Shift
      currentSemester: number
      isScholarship?: boolean
      degreeType?: $Enums.DegreeType
    }

    const dt: $Enums.DegreeType = degreeType ?? "BACHELOR"

    // Validate faculty/department exist and degree type matches
    const fac = await prisma.faculty.findUnique({ where: { id: facultyId } })
    if (!fac) return NextResponse.json({ success: false, error: { code: "FACULTY_NOT_FOUND", message: "Faculty not found" } }, { status: 400 })

    if (departmentId) {
      const dept = await prisma.department.findUnique({ where: { id: departmentId } })
      if (!dept) return NextResponse.json({ success: false, error: { code: "DEPARTMENT_NOT_FOUND", message: "Department not found" } }, { status: 400 })
      if (dept.facultyId !== fac.id)
        return NextResponse.json({ success: false, error: { code: "DEPARTMENT_MISMATCH", message: "Department not in selected faculty" } }, { status: 400 })
    }

    const twoDigitYear = Number(year)
    const entryYear = twoDigitYear >= 0 && twoDigitYear <= 99 ? 2000 + twoDigitYear : year
    const studentCode = await generateStudentCode(fac.id, twoDigitYear % 100, dt, shift)

    // Normalize phone to digits only for consistent login matching
    const normalizedPhone = phone ? String(phone).replace(/\D/g, "") : null
    if (normalizedPhone) {
      const existingUser = await prisma.user.findUnique({ where: { phone: normalizedPhone } })
      if (existingUser) {
        return NextResponse.json({ success: false, error: { code: "DUPLICATE_PHONE", message: "Phone already exists" } }, { status: 400 })
      }
    }

    // Always use the default initial password for new students
    const passwordHash = await hashPassword("000000")

    // Create user and student
    const created = await prisma.user.create({
      data: {
        email: null,
        phone: normalizedPhone,
        passwordHash,
        role: "STUDENT",
        student: {
          create: {
            studentCode,
            name,
            facultyId: fac.id,
            degreeType: dt,
            departmentId: departmentId ?? null,
            year: twoDigitYear % 100,
            shift,
            entryYear,
            currentSemester,
            isScholarship: Boolean(isScholarship),
          },
        },
      },
      select: {
        student: {
          select: {
            studentCode: true,
            name: true,
            faculty: true,
            degreeType: true,
            departmentId: true,
            year: true,
            shift: true,
            currentSemester: true,
            isActive: true,
            isScholarship: true,
          },
        },
      },
    })

    const s = created.student!
    const payload = {
      studentCode: s.studentCode,
      name: s.name,
      phone: null as string | null,
      faculty: s.faculty?.displayName || s.faculty?.name || "",
      degreeType: s.degreeType,
      departmentId: s.departmentId ?? undefined,
      year: s.year,
      shift: s.shift,
      currentSemester: s.currentSemester,
      isActive: s.isActive,
      isScholarship: s.isScholarship,
    }
    return NextResponse.json({ success: true, data: payload })
  } catch (error: any) {
    console.error("POST /api/admin/students error:", error)
    if (error instanceof PrismaClientInitializationError) {
      return NextResponse.json({ success: false, error: { code: "DATABASE_UNAVAILABLE", message: "Database service unavailable" } }, { status: 503 })
    }
    if (error instanceof PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        const target = (error as any)?.meta?.target
        if (Array.isArray(target) ? target.includes("phone") : String(target || "").includes("phone")) {
          return NextResponse.json({ success: false, error: { code: "DUPLICATE_PHONE", message: "Phone already exists" } }, { status: 400 })
        }
        return NextResponse.json({ success: false, error: { code: "UNIQUE_CONSTRAINT", message: "Duplicate value violates unique constraint" } }, { status: 400 })
      }
      return NextResponse.json({ success: false, error: { code: "DATABASE_ERROR", message: error.message } }, { status: 400 })
    }
    return NextResponse.json({ success: false, error: { code: "INTERNAL_ERROR", message: "Failed to create student" } }, { status: 500 })
  }
}
