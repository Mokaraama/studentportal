import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken, extractTokenFromHeader } from "@/lib/auth/jwt"
import { Prisma, $Enums } from "@prisma/client"

export async function GET(request: NextRequest) {
  try {
    const token = extractTokenFromHeader(request.headers.get("authorization"))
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

    const { searchParams } = new URL(request.url)
    const facultyId = searchParams.get("facultyId")
    const semester = searchParams.get("semester")
    const departmentId = searchParams.get("departmentId")
    const degree = searchParams.get("degree")

    const whereClause: Prisma.CourseWhereInput = {}
    
    if (facultyId) {
      whereClause.facultyId = facultyId
    } else if (degree) {
      const degEnum = degree === "MASTER" ? $Enums.DegreeType.MASTER : $Enums.DegreeType.BACHELOR
      whereClause.faculty = { is: { degreeType: degEnum } }
    }
    
    if (semester) {
      whereClause.semesterOffered = parseInt(semester)
    }
    
    if (departmentId) {
      whereClause.departmentId = departmentId
    }

    const courses = await prisma.course.findMany({
      where: Object.keys(whereClause).length > 0 ? whereClause : undefined,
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
      },
      orderBy: [
        { faculty: { name: 'asc' } },
        { semesterOffered: 'asc' },
        { department: { name: 'asc' } },
        { courseCode: 'asc' }
      ]
    })

    // Group courses by faculty and semester for better organization
    const groupedCourses = courses.reduce((acc: Record<string, Record<number, Array<typeof courses[number]>>>, course) => {
      const facultyName = course.faculty.name
      const semester = course.semesterOffered
      
      if (!acc[facultyName]) {
        acc[facultyName] = {}
      }
      
      if (!acc[facultyName][semester]) {
        acc[facultyName][semester] = []
      }
      
      acc[facultyName][semester].push(course)
      return acc
    }, {})

    return NextResponse.json({
      success: true,
      data: courses,
      grouped: groupedCourses
    })

  } catch (error) {
    console.error("Error fetching courses:", error)
    return NextResponse.json(
      { error: "Failed to fetch courses" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = extractTokenFromHeader(request.headers.get("authorization"))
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
      lecturerPhone
    } = body

    // Validate required fields
    if (!courseCode || !name || !credits || !semesterOffered || !facultyId) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    // Check if course code already exists
    const existingCourse = await prisma.course.findUnique({
      where: { courseCode }
    })

    if (existingCourse) {
      return NextResponse.json(
        { error: "Course code already exists" },
        { status: 400 }
      )
    }

    const course = await prisma.course.create({
      data: {
        courseCode: courseCode.toUpperCase(),
        name,
        credits: parseInt(credits),
        semesterOffered: parseInt(semesterOffered),
        facultyId,
        departmentId,
        lecturerName,
        lecturerEmail,
        lecturerPhone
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
      data: course,
      message: "Course created successfully"
    })

  } catch (error) {
    console.error("Error creating course:", error)
    return NextResponse.json(
      { error: "Failed to create course" },
      { status: 500 }
    )
  }
}
