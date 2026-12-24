import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth/middleware';
import type { Prisma, NotificationType, Shift, DegreeType } from '@prisma/client';
import { PrismaClientKnownRequestError, PrismaClientInitializationError } from '@prisma/client/runtime/library';

// Timeout helper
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

// GET /api/admin/notifications - Get notifications (with filters)
export async function GET(request: NextRequest) {
  const startTime = Date.now();
  
  try {
    const payload = await withTimeout(
      verifyToken(request),
      5000,
      "verifyToken"
    );

    if (!payload || (payload.role !== 'ADMIN' && payload.role !== 'SUPERADMIN')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const type = searchParams.get('type');
    const studentCode = searchParams.get('studentCode');
    const isRead = searchParams.get('isRead');

    const skip = (page - 1) * limit;

    // Build where clause with a safe intermediate shape to avoid `any`
    const whereObj: Record<string, unknown> = {}
    if (type) whereObj.type = type
    if (studentCode) whereObj.recipientStudentCode = studentCode
    if (isRead !== null) whereObj.isRead = isRead === 'true'
    const where = whereObj as Prisma.NotificationWhereInput

    const [notifications, totalCount] = await withTimeout(
      Promise.all([
        prisma.notification.findMany({
          where,
          include: {
            recipient: {
              select: {
                name: true,
                studentCode: true,
                faculty: true,
                year: true,
              },
            },
            createdBy: {
              select: {
                id: true,
                email: true,
                admin: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
          skip,
          take: limit,
        }),
        prisma.notification.count({ where }),
      ]),
      8000,
      "fetchNotifications"
    );

    const responseTime = Date.now() - startTime;
    const response = NextResponse.json({
      notifications,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
    
    response.headers.set('X-Response-Time', `${responseTime}ms`);
    response.headers.set('Cache-Control', 's-maxage=30, stale-while-revalidate=60');
    
    return response;
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching notifications:', errorMessage);
    
    if (errorMessage.includes('timed out')) {
      return NextResponse.json(
        { error: 'Request timeout. Please try again.', code: 'TIMEOUT_ERROR' },
        { status: 504 }
      );
    }
    
    if (error instanceof PrismaClientKnownRequestError || error instanceof PrismaClientInitializationError) {
      return NextResponse.json(
        { error: 'Database error', code: 'DATABASE_ERROR' },
        { status: 503 }
      );
    }
    
    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}

// POST /api/admin/notifications - Create new notification
export async function POST(request: NextRequest) {
  const startTime = Date.now();
  
  try {
    const payload = await withTimeout(
      verifyToken(request),
      5000,
      "verifyToken"
    );

    if (!payload || (payload.role !== 'ADMIN' && payload.role !== 'SUPERADMIN')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      type,
      title,
      message,
      data,
      target,
      recipientStudentCode,
      facultyId,
      year,
      shift,
      degreeType,
    } = body as {
      type: string
      title: string
      message: string
      data?: Record<string, unknown>
      target?: 'ALL' | 'FACULTY' | 'YEAR' | 'STUDENT' | 'DEGREE'
      recipientStudentCode?: string
      facultyId?: string
      year?: number
      shift?: string
      degreeType?: DegreeType
    };

    // basic field validation
    if (!type || !title || !message) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Resolve recipients based on target
    const adminUser = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!adminUser) return NextResponse.json({ error: 'Admin not found' }, { status: 404 });

    let recipients: { studentCode: string }[] = [];
    const where: Prisma.StudentWhereInput = {};

    const mode = (target || (recipientStudentCode ? 'STUDENT' : 'ALL')) as 'ALL' | 'FACULTY' | 'YEAR' | 'STUDENT' | 'DEGREE';

    if (mode === 'STUDENT') {
      if (!recipientStudentCode) return NextResponse.json({ error: 'recipientStudentCode is required' }, { status: 400 });
      const s = await prisma.student.findUnique({ where: { studentCode: recipientStudentCode } });
      if (!s) return NextResponse.json({ error: 'Student not found' }, { status: 404 });
      recipients = [{ studentCode: s.studentCode }];
    } else {
      if (mode === 'FACULTY') {
        if (!facultyId) return NextResponse.json({ error: 'facultyId is required' }, { status: 400 });
        where.facultyId = facultyId;
        if (shift) {
          where.shift = shift as Shift;
        }
      } else if (mode === 'DEGREE') {
        if (!degreeType) return NextResponse.json({ error: 'degreeType is required' }, { status: 400 });
        where.degreeType = degreeType;
      } else if (mode === 'YEAR') {
        if (typeof year !== 'number') return NextResponse.json({ error: 'year is required' }, { status: 400 });
        where.year = year;
        if (facultyId) {
          where.facultyId = facultyId;
        }
        if (shift) {
          where.shift = shift as Shift;
        }
      } // ALL -> no filters

      const students = await prisma.student.findMany({ where, select: { studentCode: true } });
      if (!students.length) return NextResponse.json({ error: 'No matching students found' }, { status: 404 });
      recipients = students.map(s => ({ studentCode: s.studentCode }));
    }

    // Build payloads and insert
    const now = new Date();
    const baseData = data || {};
    const rows: Prisma.NotificationCreateManyInput[] = recipients.map(r => ({
      recipientStudentCode: r.studentCode,
      type: type as NotificationType,
      title,
      message,
      data: baseData as Prisma.InputJsonValue, // Fixed type
      createdByAdminId: adminUser.id,
      createdAt: now,
    }));

    // Use createMany for performance with timeout
    await withTimeout(
      prisma.notification.createMany({ data: rows }),
      10000,
      "createNotifications"
    );

    const responseTime = Date.now() - startTime;
    console.log(`Created ${rows.length} notifications in ${responseTime}ms`);
    
    return NextResponse.json({ success: true, count: rows.length });
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error creating notification:', errorMessage);
    
    if (errorMessage.includes('timed out')) {
      return NextResponse.json(
        { error: 'Request timeout. Please try again.', code: 'TIMEOUT_ERROR' },
        { status: 504 }
      );
    }
    
    if (error instanceof PrismaClientKnownRequestError || error instanceof PrismaClientInitializationError) {
      return NextResponse.json(
        { error: 'Database error', code: 'DATABASE_ERROR' },
        { status: 503 }
      );
    }
    
    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}