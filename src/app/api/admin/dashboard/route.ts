import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { PrismaClientKnownRequestError, PrismaClientInitializationError } from "@prisma/client/runtime/library"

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
    console.log(`[${new Date().toISOString()}] Starting admin dashboard data fetch`);
    
    const user = await withTimeout(
      verifyToken(request),
      5000,
      "verifyToken"
    );
    
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPERADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get admin info to determine faculty/department scope
    const admin = await withTimeout(
      prisma.admin.findUnique({
        where: { userId: user.id },
        include: {
          faculty: true,
          department: true
        }
      }),
      5000,
      "fetchAdminInfo"
    )

    // Build where clause based on admin's faculty/department
    const studentWhereClause: Record<string, unknown> = {}
    if (admin?.facultyId) {
      studentWhereClause.facultyId = admin.facultyId
    }
    if (admin?.departmentId) {
      studentWhereClause.departmentId = admin.departmentId
    }

    // For SUPERADMIN or admins without faculty, don't filter by faculty
    const isSuperAdmin = user.role === "SUPERADMIN"
    const hasFacultyFilter = admin?.facultyId && !isSuperAdmin

    // Build course where clause based on admin's faculty/department
    const courseWhereClause: Record<string, unknown> = {}
    if (hasFacultyFilter) {
      if (admin?.departmentId) {
        courseWhereClause.departmentId = admin.departmentId
      } else if (admin?.facultyId) {
        courseWhereClause.facultyId = admin.facultyId
      }
    }

    // Get statistics in parallel with timeout
    const [
      totalStudents,
      activeStudents,
      scholarshipStudents,
      totalResults,
      recentCourses,
      performanceStats
    ] = await withTimeout(
      Promise.all([
      // Total students
      prisma.student.count({}),
      
      // Active students
      prisma.student.count({ 
        where: { 
          ...(hasFacultyFilter ? studentWhereClause : {}),
          isActive: true 
        } 
      }),
      // Scholarship students (global count, not restricted by faculty)
      prisma.student.count({
        where: {
          isScholarship: true
        }
      }),
      
      // Results uploaded this semester
      prisma.result.count({
        where: {
          ...(hasFacultyFilter ? { student: studentWhereClause } : {}),
          academicYear: new Date().getFullYear(),
          semester: Math.ceil((new Date().getMonth() + 1) / 6)
        }
      }),
      
      // Recent courses
      prisma.course.findMany({
        where: hasFacultyFilter ? courseWhereClause : {},
        take: 4,
        orderBy: { createdAt: 'desc' },
        include: {
          faculty: {
            select: {
              name: true,
              displayName: true
            }
          },
          _count: {
            select: {
              registrations: {
                where: {
                  status: "REGISTERED"
                }
              }
            }
          }
        }
      }),
      
      // Performance stats (average scores)
      prisma.result.aggregate({
        where: {
          ...(hasFacultyFilter ? { student: studentWhereClause } : {}),
          academicYear: new Date().getFullYear()
        },
        _avg: {
          examScore: true,
          courseworkScore: true
        },
        _count: {
          finalGrade: true
        }
      })
    ]),
    10000,
    "fetchDashboardStats"
  ).catch((error) => {
    console.error(`[${new Date().toISOString()}] Error fetching dashboard stats:`, error);
    // Return default values on timeout
    return [0, 0, 0, 0, [], { _avg: { examScore: 0, courseworkScore: 0 }, _count: { finalGrade: 0 } }];
  })

    // Get pending notifications count (unread notifications for students in admin's faculty)
    let pendingNotifications = 0
    if (hasFacultyFilter) {
      // Get student codes in admin's faculty
      const studentsInFaculty = await prisma.student.findMany({
        where: studentWhereClause,
        select: { studentCode: true }
      })
      const studentCodes = studentsInFaculty.map(s => s.studentCode)
      
      pendingNotifications = await prisma.notification.count({
        where: {
          recipientStudentCode: { in: studentCodes },
          isRead: false
        }
      })
    } else {
      // For SUPERADMIN or no faculty filter, count all unread notifications
      pendingNotifications = await prisma.notification.count({
        where: {
          isRead: false
        }
      })
    }

    // Calculate pass rate (assuming grades A-D are passing)
    const passingGrades = ['A', 'B', 'C', 'D']
    const passingResults = await prisma.result.count({
      where: {
        ...(hasFacultyFilter ? { student: studentWhereClause } : {}),
        academicYear: new Date().getFullYear(),
        finalGrade: { in: passingGrades }
      }
    })

    const totalResultsThisYear = await prisma.result.count({
      where: {
        ...(hasFacultyFilter ? { student: studentWhereClause } : {}),
        academicYear: new Date().getFullYear()
      }
    })

    const averagePassRate = totalResultsThisYear > 0 
      ? Math.round((passingResults / totalResultsThisYear) * 100)
      : 0

    const responseTime = Date.now() - startTime;
    console.log(`[${new Date().toISOString()}] Admin dashboard data fetched in ${responseTime}ms`);
    
    const response = NextResponse.json({
      success: true,
      data: {
        stats: {
          totalStudents,
          activeStudents,
          scholarshipStudents: scholarshipStudents,
          totalResults: totalResults,
          pendingNotifications: pendingNotifications,
        },
        performanceStats: {
          averagePassRate,
          recentActivity: [], // Placeholder for now
        },
        recentCourses: Array.isArray(recentCourses)
          ? recentCourses.map(course => ({
              id: course.id,
              code: course.courseCode,
              name: course.name,
              semester: course.semesterOffered,
              credits: course.credits,
              faculty: course.faculty?.displayName || course.faculty?.name || "Unknown",
              registrations: course._count.registrations
            }))
          : [],
        performance: (performanceStats && typeof performanceStats === 'object' && '_avg' in performanceStats && '_count' in performanceStats)
          ? {
              averageExamScore: performanceStats._avg?.examScore || 0,
              averageCourseworkScore: performanceStats._avg?.courseworkScore || 0,
              totalResults: performanceStats._count?.finalGrade || 0
            }
          : {
              averageExamScore: 0,
              averageCourseworkScore: 0,
              totalResults: 0
            }
      }
    });
    
    response.headers.set('X-Response-Time', `${responseTime}ms`);
    response.headers.set('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    
    return response;
    
  } catch (error) {
    const errorTime = Date.now();
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    console.error(`[${new Date().toISOString()}] Admin dashboard error (${errorTime - startTime}ms):`, errorMessage);
    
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
        error: "Failed to fetch dashboard data",
        code: "INTERNAL_ERROR",
        details: process.env.NODE_ENV === 'development' ? errorMessage : undefined
      }, 
      { status: 500 }
    );
  }
}