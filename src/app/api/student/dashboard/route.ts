import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"
import { calculateCumulativeGPA } from "@/lib/ultis"

export async function GET(request: NextRequest) {
    try {
        // Verify user
        const user = await verifyToken(request);
        
        if (!user || user.role !== "STUDENT") {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        // Fetch student data
        const student = await prisma.student.findUnique({
            where: { id: user.id },
            select: {
                studentCode: true,
                currentSemester: true,
                name: true,
            },
        });

        if (!student) {
            return NextResponse.json({ error: "Student not found" }, { status: 404 });
        }

        // Fetch dashboard data in parallel
        const [coursesRegistered, unreadNotifications, notifications, results] = await Promise.all([
            prisma.courseRegistration.count({
                where: {
                    studentCode: student.studentCode,
                    semester: student.currentSemester,
                    academicYear: new Date().getFullYear(),
                    status: "REGISTERED",
                },
            }),
            prisma.notification.count({
                where: { 
                    recipientStudentCode: student.studentCode, 
                    isRead: false 
                },
            }),
            prisma.notification.findMany({
                where: { recipientStudentCode: student.studentCode },
                orderBy: { createdAt: 'desc' },
                take: 5,
            }),
            prisma.result.findMany({
                where: { studentCode: student.studentCode },
                include: { course: { select: { credits: true } } },
            }),
        ]);

        // Calculate cumulative GPA using centralized function
        const currentGPA = calculateCumulativeGPA(results);
        
        // Calculate completed credits
        const completedCredits = results.reduce((sum, r) => {
            if (r.totalScore !== null && r.course?.credits) {
                return sum + r.course.credits;
            }
            return sum;
        }, 0);

        // Calculate total credits (all registered courses)
        const registrations = await prisma.courseRegistration.findMany({
            where: {
                studentCode: student.studentCode,
                status: "REGISTERED",
            },
            include: {
                course: {
                    select: {
                        credits: true,
                    },
                },
            },
        });

        const totalCredits = registrations.reduce((sum, reg) => {
            return sum + (reg.course?.credits || 0);
        }, 0);

        return NextResponse.json({
            success: true,
            data: {
                studentCode: student.studentCode,
                studentName: student.name,
                totalCourses: coursesRegistered,
                currentGPA,
                completedCredits,
                totalCredits,
                unreadNotifications,
                notifications,
                currentSemester: student.currentSemester,
            },
        });

    } catch (error) {
        console.error("Dashboard error:", error);
        return NextResponse.json({ error: "Unable to load dashboard data" }, { status: 500 });
    }
}