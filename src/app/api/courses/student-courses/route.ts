import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/auth/middleware"

export async function GET(request: NextRequest) {
  try {
    // Verify user authentication
    const user = await verifyToken(request)
    if (!user || user.role !== "STUDENT") {
      return NextResponse.json({ 
        success: false, 
        error: { code: "UNAUTHORIZED", message: "Unauthorized" } 
      }, { status: 401 })
    }

    // Get the student with faculty and department info
    const student = await prisma.student.findUnique({
      where: {
        id: user.id
      },
      include: {
        user: true
      }
    })

    if (!student) {
      return NextResponse.json({ 
          success: false, 
          error: { code: "NOT_FOUND", message: "Student not found" } 
        }, { status: 404 })
    }

    // Get the faculty to get its ID
    const faculty = await prisma.faculty.findUnique({
      where: {
        id: student.facultyId
      }
    })

    if (!faculty) {
      return NextResponse.json({ 
          success: false, 
          error: { code: "NOT_FOUND", message: "Faculty not found" } 
        }, { status: 404 })
    }

    // Get current academic year
    const currentYear = new Date().getFullYear()

    // Determine course query based on student's current semester
    let courses = []
    
    if (student.currentSemester >= 1 && student.currentSemester <= 7) {
      // Semesters 1-7: Show faculty-level courses only
      courses = await prisma.course.findMany({
        where: {
          facultyId: faculty.id,
          semesterOffered: student.currentSemester,
          departmentId: null, // Faculty-level courses (no department)
          isActive: true
        },
        include: {
          faculty: true,
          registrations: {
            where: {
              studentCode: student.studentCode,
              academicYear: currentYear,
              semester: student.currentSemester
            }
          }
        },
        orderBy: {
          courseCode: 'asc'
        }
      })
    } else if (student.currentSemester >= 8 && student.currentSemester <= 9) {
      // Semesters 8-9: Show departmental courses only
      if (!student.departmentId) {
        return NextResponse.json({ 
          success: false, 
          error: { 
            code: "NOT_FOUND", 
            message: "Department not found for student in semester 8-9" 
          } 
        }, { status: 404 })
      }

      courses = await prisma.course.findMany({
        where: {
          facultyId: faculty.id,
          departmentId: student.departmentId,
          semesterOffered: student.currentSemester,
          isActive: true
        },
        include: {
          faculty: true,
          department: true,
          registrations: {
            where: {
              studentCode: student.studentCode,
              academicYear: currentYear,
              semester: student.currentSemester
            }
          }
        },
        orderBy: {
          courseCode: 'asc'
        }
      })
    } else {
      // Invalid semester
      return NextResponse.json({ 
          success: false, 
          error: { code: "BAD_REQUEST", message: "Invalid semester" } 
        }, { status: 400 })
    }

    // Transform the data
    const transformedCourses = courses.map(course => {
      // Safely get department info if available (for semesters 8-9)
      const courseWithDept = course as { department?: { name: string } }
      const departmentInfo = courseWithDept.department ? {
        name: courseWithDept.department.name
      } : undefined

      return {
        id: course.id,
        status: course.registrations.length > 0 ? "REGISTERED" : "AVAILABLE",
        createdAt: course.createdAt.toISOString(),
        semester: course.semesterOffered,
        academicYear: currentYear,
        course: {
          id: course.id,
          code: course.courseCode,
          name: course.name,
          credits: course.credits,
          semester: course.semesterOffered,
          faculty: {
            name: course.faculty.name
          },
          department: departmentInfo,
          lecturerName: course.lecturerName || "",
          lecturerEmail: course.lecturerEmail || "",
          lecturerPhone: course.lecturerPhone || "",
          courseCode: course.courseCode,
          _count: {
            registrations: course.registrations.length
          }
        }
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        courses: transformedCourses,
        currentTerm: {
          academicYear: currentYear,
          semester: student.currentSemester
        },
        studentInfo: {
          faculty: faculty.name,
          department: student.departmentId ? (await prisma.department.findUnique({
            where: { id: student.departmentId }
          }))?.name : undefined,
          currentSemester: student.currentSemester,
          studentCode: student.studentCode
        }
      }
    })

  } catch (error) {
    console.error("Error fetching student courses:", error)
    return NextResponse.json({ 
        success: false, 
        error: { code: "INTERNAL_ERROR", message: "Internal server error" } 
      }, { status: 500 })
  }
}