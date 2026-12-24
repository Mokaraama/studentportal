import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken, extractTokenFromHeader } from "@/lib/auth/jwt"

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const url = new URL(request.url)
    const seg = url.pathname.split("/")
    const last = seg[seg.length - 1]
    const id = (params?.id ?? last) as string
    if (!id || id === "undefined" || id === "null") {
      return NextResponse.json(
        { error: "Missing course id in URL" },
        { status: 400 }
      )
    }
    const token = extractTokenFromHeader(request.headers.get("Authorization"))
    if (!token) {
      return NextResponse.json(
        { error: "No token provided" },
        { status: 401 }
      )
    }

    const payload = verifyToken(token)
    if (!payload || (payload.role !== "ADMIN" && payload.role !== "SUPERADMIN")) {
      return NextResponse.json(
        { error: "Access denied" },
        { status: 403 }
      )
    }

    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        faculty: {
          select: {
            id: true,
            name: true,
            displayName: true
          }
        },
        department: {
          select: {
            id: true,
            name: true
          }
        }
      }
    })

    if (!course) {
      return NextResponse.json(
        { error: "Course not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: course
    })

  } catch (error) {
    console.error("Error fetching course:", error)
    return NextResponse.json(
      { error: "Failed to fetch course" },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const url = new URL(request.url)
    const seg = url.pathname.split("/")
    const last = seg[seg.length - 1]
    const id = (params?.id ?? last) as string
    if (!id || id === "undefined" || id === "null") {
      return NextResponse.json(
        { error: "Missing course id in URL" },
        { status: 400 }
      )
    }
    const token = extractTokenFromHeader(request.headers.get("Authorization"))
    if (!token) {
      return NextResponse.json(
        { error: "No token provided" },
        { status: 401 }
      )
    }

    const payload = verifyToken(token)
    if (!payload || (payload.role !== "ADMIN" && payload.role !== "SUPERADMIN")) {
      return NextResponse.json(
        { error: "Access denied" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const {
      courseCode,
      name,
      credits,
      semesterOffered,
      facultyId,
      departmentId,
      lecturerName,
      lecturerEmail,
      lecturerPhone,
      isActive
    } = body

    // Check if course exists
    const existingCourse = await prisma.course.findUnique({
      where: { id }
    })

    if (!existingCourse) {
      return NextResponse.json(
        { error: "Course not found" },
        { status: 404 }
      )
    }

    // Check if new course code already exists (if changed)
    if (courseCode && courseCode !== existingCourse.courseCode) {
      const courseWithSameCode = await prisma.course.findUnique({
        where: { courseCode: courseCode.toUpperCase() }
      })

      if (courseWithSameCode) {
        return NextResponse.json(
          { error: "Course code already exists" },
          { status: 400 }
        )
      }
    }

    let targetFacultyId = existingCourse.facultyId
    if (facultyId) {
      const fac = await prisma.faculty.findUnique({ where: { id: facultyId }, select: { id: true } })
      if (!fac) {
        return NextResponse.json(
          { error: "Faculty not found" },
          { status: 400 }
        )
      }
      targetFacultyId = fac.id
    }

    if (departmentId !== undefined) {
      if (departmentId === null || departmentId === "") {
      } else {
        const dept = await prisma.department.findUnique({ where: { id: String(departmentId) }, select: { id: true, facultyId: true } })
        if (!dept) {
          return NextResponse.json(
            { error: "Department not found" },
            { status: 400 }
          )
        }
        if (!dept.facultyId || dept.facultyId !== targetFacultyId) {
          return NextResponse.json(
            { error: "Department not in selected faculty" },
            { status: 400 }
          )
        }
      }
    }

    const updatedCourse = await prisma.course.update({
      where: { id },
      data: {
        ...(courseCode && { courseCode: courseCode.toUpperCase() }),
        ...(name && { name }),
        ...(credits && { credits: parseInt(credits) }),
        ...(semesterOffered && { semesterOffered: parseInt(semesterOffered) }),
        ...(facultyId && { facultyId: targetFacultyId }),
        ...(departmentId !== undefined && { departmentId: departmentId === "" ? null : departmentId }),
        ...(lecturerName !== undefined && { lecturerName }),
        ...(lecturerEmail !== undefined && { lecturerEmail }),
        ...(lecturerPhone !== undefined && { lecturerPhone }),
        ...(isActive !== undefined && { isActive })
      },
      include: {
        faculty: {
          select: {
            id: true,
            name: true,
            displayName: true
          }
        },
        department: {
          select: {
            id: true,
            name: true
          }
        }
      }
    })

    return NextResponse.json({
      success: true,
      data: updatedCourse,
      message: "Course updated successfully"
    })

  } catch (error) {
    console.error("Error updating course:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: error instanceof Error ? error.message : "Failed to update course" } },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const url = new URL(request.url)
    const seg = url.pathname.split("/")
    const last = seg[seg.length - 1]
    const id = (params?.id ?? last) as string
    if (!id || id === "undefined" || id === "null") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Missing course id in URL" } },
        { status: 400 }
      )
    }
    const token = extractTokenFromHeader(request.headers.get("authorization"))
    if (!token) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "No token provided" } },
        { status: 401 }
      )
    }

    const payload = verifyToken(token)
    if (!payload || (payload.role !== "ADMIN" && payload.role !== "SUPERADMIN")) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
        { status: 403 }
      )
    }

    const existingCourse = await prisma.course.findUnique({
      where: { id },
      select: { id: true, courseCode: true }
    })

    if (!existingCourse) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Course not found" } },
        { status: 404 }
      )
    }

    const courseCode = existingCourse.courseCode

    const [registrationCount, resultCount] = await Promise.all([
      prisma.courseRegistration.count({ where: { courseCode } }),
      prisma.result.count({ where: { courseCode } }),
    ])

    if (registrationCount > 0 || resultCount > 0) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "CONFLICT",
            message: "Cannot delete course with existing registrations or results",
            details: { registrations: registrationCount, results: resultCount },
          },
        },
        { status: 409 }
      )
    }

    await prisma.course.delete({ where: { id } })

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error("DELETE /api/admin/courses/[id] error:", error)
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Failed to delete course" } },
      { status: 500 }
    )
  }
}
