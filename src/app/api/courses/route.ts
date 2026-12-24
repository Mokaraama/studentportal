import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { Prisma } from "@prisma/client"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const facultyId = searchParams.get("facultyId")
    const departmentId = searchParams.get("departmentId")
    const semester = searchParams.get("semester")

    const whereClause: Prisma.CourseWhereInput = {}

    if (facultyId) whereClause.facultyId = facultyId
    if (departmentId) whereClause.departmentId = departmentId
    if (semester) whereClause.semesterOffered = parseInt(semester)

    // Fetch courses based on filters
    const courses = await prisma.course.findMany({
      where: whereClause,
      select: {
        id: true,
        courseCode: true,
        name: true,
        credits: true,
        semesterOffered: true,
        facultyId: true,
        departmentId: true,
        lecturerName: true,
        isActive: true,
      },
      orderBy: [
        { courseCode: 'asc' }
      ]
    })

    return NextResponse.json({
      success: true,
      data: courses
    })

  } catch (error) {
    console.error("Error fetching courses:", error)
    return NextResponse.json({ 
      error: "Internal server error" 
    }, { status: 500 })
  }
}