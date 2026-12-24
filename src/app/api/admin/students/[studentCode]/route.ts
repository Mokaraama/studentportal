import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"

export async function PUT(request: NextRequest, { params }: { params: { studentCode: string } }) {
  try {
    const user = await verifyToken(request)
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const pathnamePut = new URL(request.url).pathname
    const basePut = "/api/admin/students/"
    const studentCode = params?.studentCode ?? decodeURIComponent(pathnamePut.startsWith(basePut) ? pathnamePut.slice(basePut.length) : "")
    if (!studentCode) {
      return NextResponse.json({ error: "Invalid student code" }, { status: 400 })
    }
    const body = await request.json()

    const student = await prisma.student.findUnique({
      where: { studentCode },
      select: {
        studentCode: true,
        degreeType: true,
        facultyId: true,
        userId: true,
        user: { select: { id: true, phone: true } },
      },
    })
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 })
    }

    const allowedFields: Record<string, unknown> = {}
    if (typeof body.name === "string") allowedFields.name = body.name.trim()
    let effectiveFacultyId = student.facultyId ?? null

    if (typeof body.facultyId === "string" && body.facultyId.trim().length > 0) {
      const faculty = await prisma.faculty.findUnique({
        where: { id: body.facultyId },
        select: { id: true, degreeType: true },
      })
      if (!faculty) {
        return NextResponse.json({ error: "Faculty not found" }, { status: 400 })
      }
      if (faculty.degreeType !== student.degreeType) {
        return NextResponse.json({ error: "Faculty degree type mismatch" }, { status: 400 })
      }
      allowedFields.facultyId = faculty.id
      effectiveFacultyId = faculty.id
    }

    if (typeof body.departmentId === "string" && body.departmentId.trim().length > 0) {
      if (!effectiveFacultyId) {
        return NextResponse.json({ error: "Select a faculty before choosing a department" }, { status: 400 })
      }
      const department = await prisma.department.findUnique({
        where: { id: body.departmentId },
        select: { id: true, facultyId: true, degreeType: true },
      })
      if (!department) {
        return NextResponse.json({ error: "Department not found" }, { status: 400 })
      }
      if (department.facultyId !== effectiveFacultyId) {
        return NextResponse.json({ error: "Department does not belong to selected faculty" }, { status: 400 })
      }
      if (department.degreeType !== student.degreeType) {
        return NextResponse.json({ error: "Department degree type mismatch" }, { status: 400 })
      }
      allowedFields.departmentId = department.id
    } else if (body.departmentId === null || body.departmentId === "") {
      allowedFields.departmentId = null
    }
    if (typeof body.shift === "string") allowedFields.shift = body.shift
    if (typeof body.currentSemester !== "undefined") {
      const sem = Number(body.currentSemester)
      if (!Number.isFinite(sem) || sem <= 0) {
        return NextResponse.json({ error: "Invalid currentSemester" }, { status: 400 })
      }
      allowedFields.currentSemester = sem
    }
    if (typeof body.isActive === "boolean") allowedFields.isActive = body.isActive
    if (typeof body.isScholarship === "boolean") allowedFields.isScholarship = body.isScholarship

    const requestedPhone = typeof body.phone === "string" ? body.phone.trim() : null
    const normalizedPhone = requestedPhone ? requestedPhone.replace(/\D/g, "") : null
    const phoneChanged = Boolean(normalizedPhone && normalizedPhone !== student.user?.phone)

    if (phoneChanged) {
      const phoneExists = await prisma.user.findFirst({
        where: { phone: normalizedPhone, id: { not: student.userId } },
        select: { id: true },
      })
      if (phoneExists) {
        return NextResponse.json({ error: "Phone number already in use" }, { status: 400 })
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (phoneChanged && normalizedPhone && student.user) {
        await tx.user.update({
          where: { id: student.user.id },
          data: { phone: normalizedPhone },
        })
      }

      return tx.student.update({
        where: { studentCode },
        data: allowedFields,
        select: {
          studentCode: true,
          name: true,
          facultyId: true,
          faculty: { select: { name: true, displayName: true } },
          degreeType: true,
          departmentId: true,
          year: true,
          shift: true,
          currentSemester: true,
          isActive: true,
          isScholarship: true,
          user: { select: { phone: true } },
        },
      })
    })

    return NextResponse.json({
      success: true,
      data: {
        studentCode: updated.studentCode,
        name: updated.name,
        phone: updated.user?.phone || "",
        faculty: updated.faculty?.displayName || updated.faculty?.name || "",
        facultyId: updated.facultyId,
        degreeType: updated.degreeType,
        departmentId: updated.departmentId ?? undefined,
        year: updated.year,
        shift: updated.shift,
        currentSemester: updated.currentSemester,
        isActive: updated.isActive,
        isScholarship: updated.isScholarship,
      },
    })
  } catch (error) {
    console.error("PUT /api/admin/students/[studentCode] error:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: error instanceof Error ? error.message : "Internal server error" } },
      { status: 500 },
    )
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { studentCode: string } }) {
  try {
    const user = await verifyToken(request)
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const pathname = new URL(request.url).pathname
    const base = "/api/admin/students/"
    const studentCode = params?.studentCode ?? decodeURIComponent(pathname.startsWith(base) ? pathname.slice(base.length) : "")
    if (!studentCode) {
      return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Invalid student code" } }, { status: 400 })
    }
    const student = await prisma.student.findUnique({
      where: { studentCode },
      select: { userId: true },
    })
    if (!student) {
      return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Student not found" } }, { status: 404 })
    }

    const [registrationCount, resultCount] = await Promise.all([
      prisma.courseRegistration.count({ where: { studentCode } }),
      prisma.result.count({ where: { studentCode } }),
    ])

    if (registrationCount > 0 || resultCount > 0) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "CONFLICT",
            message: "Cannot delete student with existing registrations or results",
            details: { registrations: registrationCount, results: resultCount },
          },
        },
        { status: 409 },
      )
    }

    await prisma.student.delete({ where: { studentCode } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("DELETE /api/admin/students/[studentCode] error:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: error instanceof Error ? error.message : "Internal server error" } },
      { status: 500 },
    )
  }
}
