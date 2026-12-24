import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"

// Timeout helper to prevent hanging queries
const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> => {
  return new Promise((resolve, reject) => {
    let timeoutId: NodeJS.Timeout | null = null
    let settled = false

    const cleanup = () => {
      if (timeoutId) {
        clearTimeout(timeoutId)
        timeoutId = null
      }
    }

    timeoutId = setTimeout(() => {
      if (!settled) {
        settled = true
        cleanup()
        reject(new Error(`Operation timed out after ${ms}ms`))
      }
    }, ms)

    promise.then(
      (result) => {
        if (!settled) {
          settled = true
          cleanup()
          resolve(result)
        }
      },
      (error) => {
        if (!settled) {
          settled = true
          cleanup()
          reject(error)
        }
      }
    )
  })
}

export async function GET(request: NextRequest) {
  try {
    let user;
    try {
      user = await withTimeout(verifyToken(request), 5000);
    } catch {
      return NextResponse.json({ error: "Authentication failed" }, { status: 401 });
    }

    if (!user || user.role !== "STUDENT") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const student = await withTimeout(
      prisma.student.findUnique({
        where: { id: user.id }, // user.id is the student's primary key from JWT
        select: { studentCode: true },
      }),
      8000
    )

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 })
    }

    const results = await withTimeout(
      prisma.result.findMany({
        where: { studentCode: student.studentCode },
        include: {
          course: {
            select: {
              name: true,
              credits: true,
            },
          },
        },
        orderBy: [{ academicYear: "desc" }, { semester: "desc" }],
      }),
      10000
    )

    // Define a type for the course result object
    type CourseResult = {
      courseCode: string;
      courseName: string;
      credits: number;
      examScore: number | null;
      courseworkScore: number | null;
      totalScore: number | null;
      finalGrade: string | null;
    };

    // Group results by semester and academic year
    const semesterGroups: {
      [key: string]: {
        academicYear: number;
        semester: number;
        courses: CourseResult[];
      };
    } = {};

    for (const result of results) {
      const key = `${result.academicYear}-${result.semester}`;
      if (!semesterGroups[key]) {
        semesterGroups[key] = {
          academicYear: result.academicYear,
          semester: result.semester,
          courses: [],
        };
      }
      semesterGroups[key].courses.push({
        courseCode: result.courseCode,
        courseName: result.course.name,
        credits: result.course.credits,
        examScore: result.examScore,
        courseworkScore: result.courseworkScore,
        totalScore: result.totalScore,
        finalGrade: result.finalGrade,
      });
    }

    const groupedResults = Object.values(semesterGroups);

    return NextResponse.json({ success: true, data: groupedResults })
  } catch (error) {
    console.error("Academic records API error:", error)
    
    if (error instanceof Error && error.message.includes("timed out")) {
      return NextResponse.json(
        { error: "Request timeout. Please try again.", code: "TIMEOUT_ERROR" },
        { status: 504 }
      )
    }
    
    return NextResponse.json(
      { error: "Failed to fetch academic records", code: "INTERNAL_ERROR" },
      { status: 500 }
    )
  }
}