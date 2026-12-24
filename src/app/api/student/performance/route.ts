import { NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { PrismaClientKnownRequestError, PrismaClientInitializationError } from "@prisma/client/runtime/library"
import { calculateGrade, calculateCumulativeGPA } from "@/lib/ultis"

// Timeout helper to prevent hanging requests
const withTimeout = <T>(promise: Promise<T>, ms: number, operationName: string): Promise<T> => {
  return new Promise((resolve, reject) => {
    let settled = false;
    let timeoutId: NodeJS.Timeout | null = null;
    
    const cleanup = () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    };
    
    timeoutId = setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        console.error(`[${new Date().toISOString()}] Timeout for operation: ${operationName}`);
        reject(new Error(`Operation "${operationName}" timed out after ${ms}ms`));
      }
    }, ms);

    promise.then(
      (result) => {
        if (!settled) {
          settled = true;
          cleanup();
          resolve(result);
        }
      },
      (error) => {
        if (!settled) {
          settled = true;
          cleanup();
          reject(error);
        }
      }
    );
  });
};

export async function GET(request: NextRequest) {
  const startTime = Date.now();
  
  try {
    console.log(`[${new Date().toISOString()}] Starting performance data fetch`);
    
    const user = await withTimeout(
      verifyToken(request),
      5000,
      "verifyToken"
    );
    
    if (!user || user.role !== "STUDENT") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const student = await withTimeout(
      prisma.student.findUnique({
        where: { id: user.id }, // user.id is the student's primary key from JWT
        include: {
          results: {
            include: { course: true },
            orderBy: { createdAt: "asc" },
          },
        },
      }),
      8000,
      "fetchStudentPerformance"
    )
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    console.log(`[${new Date().toISOString()}] Processing ${student.results.length} results`);

    // Group results by semester with error handling
    const semesterMap = new Map<string, { totalCredits: number; weightedGPA: number }>();
    
    try {
      for (const r of student.results) {
        const key = `${r.academicYear}-${r.semester}`;
        const current = semesterMap.get(key) || { totalCredits: 0, weightedGPA: 0 };
        const credits = r.course?.credits ?? 0;
        const gp = typeof r.totalScore === "number" ? calculateGrade(r.totalScore).gpa : 0;
        current.totalCredits += credits;
        current.weightedGPA += gp * credits;
        semesterMap.set(key, current);
      }
    } catch (calcError) {
      console.error(`[${new Date().toISOString()}] Error grouping results:`, calcError);
    }
    
    const gpaTrend = Array.from(semesterMap.entries()).map(([key, data]) => ({
      label: key,
      value: data.totalCredits > 0 ? Number((data.weightedGPA / data.totalCredits).toFixed(2)) : 0
    }));
    
    // Calculate cumulative GPA using centralized function
    const cumulativeGPA = calculateCumulativeGPA(student.results);
    const progress = Math.round((cumulativeGPA / 5.0) * 100);
    
    const responseTime = Date.now() - startTime;
    console.log(`[${new Date().toISOString()}] Performance data fetched in ${responseTime}ms`);
    
    const response = NextResponse.json({
      success: true,
      data: {
        gpaTrend,
        progress,
        cumulativeGPA,
      }
    });
    
    response.headers.set('X-Response-Time', `${responseTime}ms`);
    response.headers.set('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    
    return response;
    
  } catch (error) {
    const errorTime = Date.now();
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    console.error(`[${new Date().toISOString()}] Performance API error (${errorTime - startTime}ms):`, errorMessage);
    
    // Handle specific error types
    if (errorMessage.includes('timed out')) {
      return NextResponse.json(
        { 
          error: "Service temporarily unavailable. Please try again.",
          code: "TIMEOUT_ERROR"
        }, 
        { 
          status: 503,
          headers: { 'Retry-After': '5' }
        }
      );
    }

    if (error instanceof PrismaClientInitializationError || 
        error instanceof PrismaClientKnownRequestError) {
      return NextResponse.json(
        { 
          error: "Database service unavailable. Please try again later.",
          code: "DATABASE_ERROR"
        },
        { status: 503 }
      );
    }
    
    return NextResponse.json(
      { 
        error: "Failed to fetch performance data",
        code: "INTERNAL_ERROR",
        details: process.env.NODE_ENV === 'development' ? errorMessage : undefined
      }, 
      { status: 500 }
    );
  }
}
