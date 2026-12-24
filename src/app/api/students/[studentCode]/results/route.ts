import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { calculateCumulativeGPA } from "@/lib/ultis"
import { prisma } from "@/lib/prisma"
import { PrismaClientKnownRequestError, PrismaClientInitializationError } from "@prisma/client/runtime/library"

// Constants for better maintainability
const MAX_RESULTS = 100
const DB_TIMEOUT = 10000

// Helper for timeouts - improved cleanup to prevent memory leaks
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
        reject(new Error(`Database operation timed out after ${ms}ms`))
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

export async function GET(request: NextRequest, { params }: { params: Promise<{ studentCode: string }> }) {
  const startTime = Date.now();
  let cleanStudentCode = ""; // Initialize outside try block for error logging
  
  try {
    const { studentCode } = await params;

    // Input validation
    if (!studentCode || typeof studentCode !== 'string' || studentCode.trim().length === 0) {
      return NextResponse.json({ 
        error: "Invalid student code",
        code: "VALIDATION_ERROR"
      }, { status: 400 });
    }

    // Clean the student code
    cleanStudentCode = studentCode.trim().toUpperCase();

    console.log(`[${new Date().toISOString()}] Fetching results for student: ${cleanStudentCode}`);

    const token = await withTimeout(verifyToken(request), 5000);
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Authorization check
    if (token.role === "STUDENT" && token.studentCode !== cleanStudentCode) {
      console.warn(`[${new Date().toISOString()}] Unauthorized access attempt: Student ${token.studentCode} tried to access ${cleanStudentCode}'s results`);
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Fetch results with timeout protection
    const results = await withTimeout(
      prisma.result.findMany({
        where: { 
          studentCode: cleanStudentCode
        },
        orderBy: [
          { academicYear: "desc" }, 
          { semester: "desc" },
          { courseCode: "asc" }
        ],
        include: { 
          course: { 
            select: { 
              name: true, 
              courseCode: true, 
              credits: true, 
              lecturerName: true 
            } 
          } 
        },
        take: MAX_RESULTS,
      }),
      DB_TIMEOUT
    );

    console.log(`[${new Date().toISOString()}] Found ${results.length} results for student ${cleanStudentCode}`);

    // Transform results with null safety and group by semester
    const mappedResults = results.map((r) => ({
      id: r.id,
      courseCode: r.courseCode,
      courseName: r.course?.name || `Course ${r.courseCode}`,
      lecturerName: r.course?.lecturerName ?? "Not assigned",
      credits: r.course?.credits ?? 0,
      semester: r.semester,
      academicYear: r.academicYear,
      examScore: r.examScore,
      courseworkScore: r.courseworkScore,
      totalScore: r.totalScore,
      finalGrade: r.finalGrade,
      createdAt: r.createdAt,
    }));

    // Group results by semester and academic year
    const semesterGroups: { [key: string]: typeof mappedResults } = {};
    for (const result of mappedResults) {
      const key = `${result.academicYear}-${result.semester}`;
      if (!semesterGroups[key]) {
        semesterGroups[key] = [];
      }
      semesterGroups[key].push(result);
    }

    // Convert to semester groups format expected by frontend
    const semesterGroupArray = Object.entries(semesterGroups).map(([key, courses]) => {
      const [academicYear, semester] = key.split('-').map(Number);
      return {
        academicYear,
        semester,
        courses: courses.map(course => ({
          id: course.id,
          courseCode: course.courseCode,
          courseName: course.courseName,
          credits: course.credits,
          examScore: course.examScore,
          courseworkScore: course.courseworkScore,
          totalScore: course.totalScore,
          finalGrade: course.finalGrade,
        }))
      };
    }).sort((a, b) => {
      if (a.academicYear !== b.academicYear) return b.academicYear - a.academicYear;
      return b.semester - a.semester;
    });

    // Compute cumulative GPA using centralized function
    const cumulativeGPA = calculateCumulativeGPA(results);
    
    // Calculate total credits and track latest creation date
    let totalCredits = 0;
    let latestCreatedAt: Date | null = null;

    try {
      for (const r of results) {
        // Skip results with null totalScore
        if (r.totalScore === null) {
          continue;
        }
        
        const credits = r.course?.credits ?? 0;
        
        if (credits > 0) {
          totalCredits += credits;
        }

        // Track latest creation date
        if (r.createdAt && (!latestCreatedAt || r.createdAt > latestCreatedAt)) {
          latestCreatedAt = r.createdAt;
        }
      }
    } catch (calcError) {
      console.error(`[${new Date().toISOString()}] Error processing results:`, calcError);
      // Continue with default values
    }

    const responseTime = Date.now() - startTime;
    console.log(`[${new Date().toISOString()}] Results fetched in ${responseTime}ms for student ${cleanStudentCode}`);

    const response = NextResponse.json({
      success: true,
      data: {
        results: semesterGroupArray,
        cumulativeGPA,
        totalCredits,
        lastUpdated: latestCreatedAt,
        hasPendingResults: false,
        pagination: {
          count: semesterGroupArray.length,
          hasMore: false, // You could implement actual pagination here
          limit: MAX_RESULTS
        }
      },
    });

    // Add performance headers
    response.headers.set('X-Response-Time', `${responseTime}ms`);
    response.headers.set('Cache-Control', 's-maxage=300, stale-while-revalidate=600'); // Cache for 5 minutes

    return response;

  } catch (error) {
    console.error("Error fetching student results:", error);
    
    const errorTime = Date.now();
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    console.error(`[${new Date().toISOString()}] Results API error (${errorTime - startTime}ms):`, {
      error: errorMessage,
      studentCode: cleanStudentCode,
      stack: error instanceof Error ? error.stack : undefined
    });

    // Handle specific error types
    if (error instanceof Error && error.message.includes('timed out')) {
      return NextResponse.json(
        { 
          error: "Request timeout. Please try again.",
          code: "TIMEOUT_ERROR"
        }, 
        { 
          status: 504,
          headers: { 'Retry-After': '5' }
        }
      );
    }

    if (error instanceof PrismaClientKnownRequestError) {
      // Handle specific Prisma errors
      if (error.code === 'P2025') {
        return NextResponse.json(
          { error: "Student not found", code: "STUDENT_NOT_FOUND" },
          { status: 404 }
        );
      }
      
      return NextResponse.json(
        { 
          error: "Database error occurred",
          code: "DATABASE_ERROR"
        },
        { status: 500 }
      );
    }

    if (error instanceof PrismaClientInitializationError) {
      return NextResponse.json(
        { 
          error: "Database service unavailable",
          code: "SERVICE_UNAVAILABLE"
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { 
        error: "Failed to fetch student results",
        code: "INTERNAL_ERROR",
        details: process.env.NODE_ENV === 'development' ? errorMessage : undefined
      }, 
      { status: 500 }
    );
  }
}