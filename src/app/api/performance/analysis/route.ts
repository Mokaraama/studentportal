import { calculateGrade } from "@/lib/ultis"
import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth/middleware"
import { prisma } from "@/lib/prisma"

interface SemesterData {
  academicYear: number
  semester: number
  gpa: number
  credits: number
  courses: number
}

export async function GET(request: NextRequest) {
  try {
    const user = await verifyToken(request)

    if (!user || user.role !== "STUDENT") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const student = await prisma.student.findUnique({
      where: { id: user.id }, // user.id is the student's primary key from JWT
      include: {
        results: {
          include: {
            course: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    })

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 })
    }

    // Calculate semester-wise performance - use academicYear instead of course semester
    const semesterPerformance = new Map<string, { totalCredits: number; weightedGPA: number; courses: number }>()

    for (const result of student.results) {
      // Skip results with null totalScore
      if (result.totalScore === null) {
        continue
      }

      // Create a unique key using academicYear and semester from Result
      const semesterKey = `${result.academicYear}-${result.semester}`
      const current = semesterPerformance.get(semesterKey) || { totalCredits: 0, weightedGPA: 0, courses: 0 }

      // Use finalGrade for GPA calculation (since grade field doesn't exist)
      const gradePoints = calculateGrade(result.totalScore).gpa
      current.totalCredits += result.course.credits
      current.weightedGPA += gradePoints * result.course.credits
      current.courses += 1

      semesterPerformance.set(semesterKey, current)
    }

    // Calculate overall GPA
    let totalCredits = 0
    let totalWeightedGPA = 0

    const semesterData = Array.from(semesterPerformance.entries())
      .map(([semesterKey, data]) => {
        const gpa = data.totalCredits > 0 ? data.weightedGPA / data.totalCredits : 0
        totalCredits += data.totalCredits
        totalWeightedGPA += data.weightedGPA

        const [academicYear, semester] = semesterKey.split('-')

        return {
          academicYear: parseInt(academicYear),
          semester: parseInt(semester),
          gpa: Number.parseFloat(gpa.toFixed(2)),
          credits: data.totalCredits,
          courses: data.courses,
        }
      })
      .sort((a, b) => {
        // Sort by academic year first, then semester
        if (a.academicYear !== b.academicYear) {
          return a.academicYear - b.academicYear
        }
        return a.semester - b.semester
      })

    const overallGPA = totalCredits > 0 ? totalWeightedGPA / totalCredits : 0

    // Get or create performance analysis - use studentCode instead of student.id
    let analysis = await prisma.performanceAnalysis.findFirst({
      where: { studentCode: student.studentCode },
      include: {
        recommendations: {
          orderBy: { createdAt: "desc" },
          take: 5,
        },
        alerts: {
          where: { isResolved: false },
          orderBy: { createdAt: "desc" },
        },
      },
    })

    if (!analysis) {
      // Create analysis with existing schema fields only
      analysis = await prisma.performanceAnalysis.create({
        data: {
          studentCode: student.studentCode,
          semester: semesterData.length > 0 ? semesterData[semesterData.length - 1].semester : 1,
          academicYear: semesterData.length > 0 ? semesterData[semesterData.length - 1].academicYear : new Date().getFullYear(),
          performanceLevel: calculatePerformanceLevel(overallGPA),
          analysis: generatePerformanceAnalysis(semesterData, overallGPA),
        },
        include: {
          recommendations: true,
          alerts: true,
        },
      })
    } else {
      // Update existing analysis with existing schema fields only
      analysis = await prisma.performanceAnalysis.update({
        where: { id: analysis.id },
        data: {
          performanceLevel: calculatePerformanceLevel(overallGPA),
          analysis: generatePerformanceAnalysis(semesterData, overallGPA),
        },
        include: {
          recommendations: {
            orderBy: { createdAt: "desc" },
            take: 5,
          },
          alerts: {
            where: { isResolved: false },
            orderBy: { createdAt: "desc" },
          },
        },
      })
    }

    return NextResponse.json({
      success: true,
      data: {
        overallGPA: Number.parseFloat(overallGPA.toFixed(2)),
        totalCredits,
        semesterData,
        analysis: {
          recommendations: analysis.recommendations ?? [],
          alerts: analysis.alerts ?? [],
        },
      },
    })
  } catch (error) {
    console.error("Error fetching performance analysis:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

function calculatePerformanceLevel(gpa: number): "EXCELLENT" | "STABLE" | "WARNING" | "CRITICAL" {
  if (gpa >= 3.5) return "EXCELLENT"
  if (gpa >= 2.5) return "STABLE"
  if (gpa >= 2.0) return "WARNING"
  return "CRITICAL"
}

function generatePerformanceAnalysis(semesterData: SemesterData[], overallGPA: number): string {
  if (semesterData.length === 0) {
    return "No academic data available yet."
  }

  const latestSemester = semesterData[semesterData.length - 1]
  const trend = calculateTrend(semesterData)

  return `Overall GPA: ${overallGPA.toFixed(2)}. ${trend}. Latest semester (${latestSemester.academicYear}-${latestSemester.semester}): ${latestSemester.gpa.toFixed(2)} GPA with ${latestSemester.credits} credits completed.`
}

function calculateTrend(semesterData: SemesterData[]): string {
  if (semesterData.length < 2) {
    return "Insufficient data to determine trend"
  }

  const recent = semesterData.slice(-2)
  const change = recent[1].gpa - recent[0].gpa

  if (change > 0.1) return "Improving performance trend"
  if (change < -0.1) return "Declining performance trend"
  return "Stable performance trend"
}