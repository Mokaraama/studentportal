"use client"

import { useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { apiClient } from "@/lib/api/client"
import { Line, Doughnut } from "react-chartjs-2"
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  Title,
  CategoryScale,
  Tooltip,
  Legend,
  ArcElement,
} from "chart.js"
import { useToast } from "@/components/ui/use-toast"
import { ArrowLeft, TrendingUp, Award, BookOpen, Target, Star, Zap } from "lucide-react"
import { ProtectedRoute } from "@/components/protected-route"
import { StudentLayout } from "@/components/student-layout"

Chart.register(LineController, LineElement, PointElement, LinearScale, Title, CategoryScale, Tooltip, Legend, ArcElement)

type ApiResponse<T> = {
  success: boolean
  message?: string
  data?: T
}

// shape returned by /api/student/performance
type PerformanceData = {
  gpaTrend: { label: string; value: number }[]
  progress: number
}

// shape returned by /api/student/dashboard
type DashboardData = {
  currentGPA: number
}

interface Result {
  id: string
  courseCode: string
  lecturerName?: string | null
  credits: number | string
  semester: number | string
  academicYear: number | string
  finalGrade: string
  createdAt: string
}

export default function StudentPerformancePage() {
  const { toast } = useToast()

  // Minimal state set to reduce rerenders
  const [gpaTrend, setGpaTrend] = useState<number[]>([3.2, 3.4, 3.6, 3.5, 3.7, 3.8]);
  const [gpaLabels, setGpaLabels] = useState<string[]>(['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6']);
  const [cumulativeGPA, setCumulativeGPA] = useState<number>(3.6);
  const [progress, setProgress] = useState<number>(75);
  const [loading, setLoading] = useState<boolean>(true);

  const getPerformanceLevel = (gpa: number) => {
    if (gpa >= 4.0) return { level: "Excellent", color: "text-green-600", bgColor: "bg-green-100", description: "Outstanding academic performance!" }
    if (gpa >= 3.5) return { level: "Very Good", color: "text-blue-600", bgColor: "bg-blue-100", description: "Strong academic performance" }
    if (gpa >= 3.0) return { level: "Good", color: "text-yellow-600", bgColor: "bg-yellow-100", description: "Solid academic standing" }
    if (gpa >= 2.5) return { level: "Satisfactory", color: "text-orange-600", bgColor: "bg-orange-100", description: "Meeting academic requirements" }
    return { level: "Needs Improvement", color: "text-red-600", bgColor: "bg-red-100", description: "Focus on improvement needed" }
  }

  const getRecommendation = (gpa: number, trend: number[]) => {
    const isImproving = trend.length > 1 && trend[trend.length - 1] > trend[0]
    const isDeclining = trend.length > 1 && trend[trend.length - 1] < trend[0]

    if (gpa >= 4.0) {
      return "Maintain your excellent study habits! Consider taking on leadership roles or advanced courses."
    } else if (gpa >= 3.5) {
      if (isImproving) return "Great progress! Continue focusing on consistent study routines and active class participation."
      return "You're doing well! Try to identify specific areas for minor improvements to reach the next level."
    } else if (gpa >= 3.0) {
      if (isImproving) return "Good improvement trend! Keep attending all classes and reviewing materials regularly."
      if (isDeclining) return "Focus on time management and seek help from professors during office hours."
      return "Solid foundation! Work on improving your note-taking and exam preparation strategies."
    } else {
      return "Focus on attending all classes, completing assignments on time, and utilizing campus tutoring resources. Don't hesitate to ask for help!"
    }
  }

  async function fetchWithTimeout<T>(url: string, opts: RequestInit = {}, ms = 8000): Promise<ApiResponse<T>> {
    const controller = new AbortController()
    const id = setTimeout(() => controller.abort(), ms)
    try {
      const response = await apiClient.get<T>(url, {
        ...opts,
        signal: controller.signal,
      })

      if (response && typeof response === "object" && "success" in response) {
        return response
      }

      return {
        success: false,
        message: "Invalid response format from server",
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error occurred"
      return {
        success: false,
        message: `Request failed: ${message}`,
      }
    } finally {
      clearTimeout(id)
    }
  }

  useEffect(() => {
    let cancelled = false

    async function loadAll() {
      setLoading(true)

      try {
        const studentCode = typeof window !== "undefined" ? localStorage.getItem("studentCode") : null

        const performancePromise = fetchWithTimeout<PerformanceData>("/api/student/performance", {}, 8000)
        const dashboardPromise = fetchWithTimeout<DashboardData>("/api/student/dashboard", {}, 8000)

        const [perfRes, dashRes] = await Promise.all([performancePromise, dashboardPromise])

        if (cancelled) return

        // performance
        if (perfRes?.success && perfRes.data) {
          setGpaTrend(perfRes.data.gpaTrend.map((g) => g.value))
          setGpaLabels(perfRes.data.gpaTrend.map((g) => g.label))
          setProgress(typeof perfRes.data.progress === "number" ? Math.round(perfRes.data.progress) : 0)
        } else {
          if (perfRes && !perfRes.success && perfRes.message?.includes("NETWORK_ERROR")) {
            toast({ title: "Connection issue", description: "Unable to load performance data", variant: "destructive" })
          }
        }

        // dashboard
        if (dashRes?.success && dashRes.data) {
          const gpa = typeof dashRes.data.currentGPA === "number" ? dashRes.data.currentGPA : 0
          setCumulativeGPA(gpa)
          setProgress((prev) => {
            return prev > 0 ? prev : Math.round((gpa / 5) * 100)
          })
        }

        if (studentCode) {
          try {
            const resultsRes = await fetchWithTimeout<{ results: Result[] }>(
              `/api/students/${studentCode}/results`,
              {},
              8000,
            )
            if (!cancelled && resultsRes?.success && resultsRes.data?.results) {
              // Results data available but not used in current UI
            }
          } catch (err) {
            if (process.env.NODE_ENV === "development") {
              console.error("Results fetch error:", err)
            }
          }
        }
      } catch (err) {
        if (process.env.NODE_ENV === "development") {
          console.error("Performance page error:", err)
        }
        const message = err instanceof Error ? err.message : "Unexpected error"
        toast({ title: "Load error", description: message, variant: "destructive" })
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadAll()

    return () => {
      cancelled = true
    }
  }, [toast])

  // chart data memoized
  const chartData = useMemo(
    () => ({
      labels: gpaLabels,
      datasets: [
        {
          label: "GPA Trend",
          data: gpaTrend,
          tension: 0.4,
          fill: true,
          borderWidth: 3,
          backgroundColor: "rgba(0, 0, 0, 0.1)",
          borderColor: "#000000",
          pointBackgroundColor: "#000000",
          pointBorderColor: "#ffffff",
          pointBorderWidth: 2,
          pointRadius: 5,
          pointHoverRadius: 7,
        },
      ],
    }),
    [gpaLabels, gpaTrend],
  )

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          mode: "index" as const,
          intersect: false,
          backgroundColor: "rgba(0, 0, 0, 0.9)",
          titleColor: "#ffffff",
          bodyColor: "#ffffff",
          borderColor: "#000000",
          borderWidth: 1,
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          min: 0,
          max: 5,
          ticks: {
            stepSize: 1,
            color: "#666666",
          },
          grid: {
            color: "rgba(102, 102, 102, 0.2)",
          },
        },
        x: {
          grid: {
            display: false,
          },
          ticks: {
            color: "#666666",
          },
        },
      },
      animation: {
        duration: 700,
      },
    }),
    [],
  )

  // Performance distribution data for doughnut chart
  const performanceData = useMemo(() => {
    const performanceLevel = getPerformanceLevel(cumulativeGPA)
    const currentLevel = performanceLevel.level
    const remaining = 100 - progress
    
    return {
      labels: [currentLevel, 'Remaining Potential'],
      datasets: [
        {
          data: [progress, remaining],
          backgroundColor: [
            currentLevel === 'Excellent' ? '#10b981' :
            currentLevel === 'Very Good' ? '#3b82f6' :
            currentLevel === 'Good' ? '#eab308' :
            currentLevel === 'Satisfactory' ? '#f97316' : '#ef4444',
            '#e5e7eb'
          ],
          borderWidth: 2,
          borderColor: '#ffffff',
          hoverOffset: 8
        }
      ]
    }
  }, [progress, cumulativeGPA])

  const performanceOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          callbacks: {
            label: function(context: { label: string; parsed: number }) {
              return `${context.label}: ${context.parsed}%`
            }
          }
        }
      },
      animation: {
        animateScale: true,
        animateRotate: true
      }
    }),
    [],
  )

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={["STUDENT"]}>
        <StudentLayout>
          <div className="min-h-screen bg-gradient-to-br from-gray-50 via-gray-100 to-gray-200 flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin rounded-full h-16 w-16 border-4 border-gray-300 border-t-black mx-auto mb-4"></div>
              <p className="text-muted-foreground text-lg">Loading your performance analytics...</p>
            </div>
          </div>
        </StudentLayout>
      </ProtectedRoute>
    )
  }

  const performanceLevel = getPerformanceLevel(cumulativeGPA)
  const recommendation = getRecommendation(cumulativeGPA, gpaTrend)
  const isImproving = gpaTrend.length > 1 && gpaTrend[gpaTrend.length - 1] > gpaTrend[0]

  return (
    <ProtectedRoute allowedRoles={["STUDENT"]}>
      <StudentLayout>
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-gray-100 to-gray-200">
          <div className="container mx-auto py-8 px-4">
            {/* Header Section */}
            <div className="flex items-center gap-4 mb-8">
              <Button 
                variant="outline" 
                onClick={() => window.history.back()}
                className="flex items-center gap-2 shadow-sm hover:shadow-md transition-all border-gray-300 text-gray-700 hover:bg-gray-100"
              >
                <ArrowLeft className="h-4 w-4" />
                Go Back
              </Button>
              <div className="flex items-center gap-3">
                <div className="p-3 bg-gradient-to-r from-gray-800 to-black rounded-xl shadow-lg">
                  <TrendingUp className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">Academic Performance</h1>
                  <p className="text-gray-600 mt-1">Track your progress and academic achievements</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Main Performance Card - 2/3 width */}
              <div className="lg:col-span-2 space-y-8">
                <Card className="border-0 shadow-xl bg-white/90 backdrop-blur-lg border border-gray-200">
                  <CardHeader className="bg-gradient-to-r from-gray-800 to-black text-white rounded-t-lg">
                    <div className="flex items-center gap-3">
                      <Award className="h-6 w-6" />
                      <div>
                        <CardTitle className="text-xl">Academic Performance Overview</CardTitle>
                        <CardDescription className="text-gray-300">
                          Your GPA progression and current standing
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="flex flex-col lg:flex-row gap-8 items-center">
                      {/* Progress Circle */}
                      <div className="flex flex-col items-center justify-center w-full lg:w-1/3">
                        <div className="relative flex items-center justify-center w-40 h-40 mb-4">
                          <svg className="absolute transform -rotate-90" width="160" height="160" viewBox="0 0 160 160">
                            <circle cx="80" cy="80" r="70" stroke="#e5e7eb" strokeWidth="12" fill="none" />
                            <circle
                              cx="80"
                              cy="80"
                              r="70"
                              stroke="url(#gradient)"
                              strokeWidth="12"
                              fill="none"
                              strokeDasharray={439.8}
                              strokeDashoffset={439.8 * (1 - progress / 100)}
                              strokeLinecap="round"
                              style={{ transition: "stroke-dashoffset 1s ease" }}
                            />
                            <defs>
                              <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor="#4b5563" />
                                <stop offset="100%" stopColor="#000000" />
                              </linearGradient>
                            </defs>
                          </svg>
                          <div className="text-center">
                            <span className="text-3xl font-bold text-gray-900 block">{progress}%</span>
                            <span className="text-sm text-gray-600">Progress</span>
                          </div>
                        </div>
                        
                        <div className="text-center space-y-3">
                          <div>
                            <p className="text-sm text-gray-600 mb-1">Cumulative GPA</p>
                            <p className="text-2xl font-bold text-gray-900">
                              {cumulativeGPA.toFixed(2)}<span className="text-lg text-gray-500">/5.00</span>
                            </p>
                            <Badge className={`${performanceLevel.bgColor} ${performanceLevel.color} border-0 mt-1`}>
                              {performanceLevel.level}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      {/* Chart */}
                      <div className="flex-1 w-full">
                        <div className="mb-4">
                          <h3 className="font-semibold text-gray-900 text-lg mb-2">GPA Trend Over Time</h3>
                          <p className="text-sm text-gray-600">Track your academic performance across semesters</p>
                        </div>
                        <div className="h-64 w-full">
                          <Line data={chartData} options={chartOptions} />
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Performance Analysis Section */}
                <Card className="border-0 shadow-xl bg-white/90 backdrop-blur-lg border border-gray-200">
                  <CardHeader className="bg-gradient-to-r from-gray-800 to-black text-white rounded-t-lg">
                    <div className="flex items-center gap-3">
                      <Target className="h-6 w-6" />
                      <div>
                        <CardTitle className="text-xl">Performance Analysis & Guidance</CardTitle>
                        <CardDescription className="text-gray-300">
                          Personalized insights and recommendations
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="space-y-6">
                      {/* Current Status */}
                      <div className={`p-4 rounded-lg border-l-4 ${performanceLevel.bgColor} ${performanceLevel.color} border-current`}>
                        <h4 className="font-semibold mb-2">Current Academic Status</h4>
                        <p className="text-sm">{performanceLevel.description}</p>
                        {isImproving && (
                          <div className="flex items-center gap-2 mt-2">
                            <TrendingUp className="h-4 w-4" />
                            <span className="text-sm font-medium">Positive trend detected! Keep it up!</span>
                          </div>
                        )}
                      </div>

                      {/* Recommendation */}
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <h4 className="font-semibold text-blue-900 mb-2 flex items-center gap-2">
                          <Zap className="h-4 w-4" />
                          Your Action Plan
                        </h4>
                        <p className="text-blue-800 text-sm leading-relaxed">{recommendation}</p>
                      </div>

                      {/* Encouragement */}
                      <div className="bg-gradient-to-r from-green-50 to-emerald-100 border border-green-200 rounded-lg p-4">
                        <h4 className="font-semibold text-green-900 mb-2 flex items-center gap-2">
                          <Star className="h-4 w-4" />
                          Words of Encouragement
                        </h4>
                        <p className="text-green-800 text-sm leading-relaxed">
                          {cumulativeGPA >= 3.5 
                            ? "Your dedication to academic excellence is truly inspiring! Remember that consistent effort leads to lasting success. Keep challenging yourself and don&apos;t forget to celebrate your achievements along the way."
                            : cumulativeGPA >= 3.0
                            ? "You're building a solid foundation for your future! Every assignment completed and every class attended brings you closer to your goals. Stay persistent and trust the process."
                            : "Every expert was once a beginner. Your journey matters, and each small improvement is a victory. Focus on progress, not perfection, and remember that seeking help is a sign of strength, not weakness."
                          }
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Sidebar - 1/3 width */}
              <div className="space-y-6">
                {/* Performance Distribution */}
                <Card className="border-0 shadow-xl bg-white/90 backdrop-blur-lg border border-gray-200">
                  <CardHeader className="bg-gradient-to-r from-gray-800 to-black text-white rounded-t-lg">
                    <div className="flex items-center gap-3">
                      <BookOpen className="h-6 w-6" />
                      <div>
                        <CardTitle className="text-xl">Performance Distribution</CardTitle>
                        <CardDescription className="text-gray-300">
                          Your current achievement level
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="h-64 w-full">
                      <Doughnut data={performanceData} options={performanceOptions} />
                    </div>
                    <div className="mt-4 text-center">
                      <p className="text-sm text-gray-600">
                        You&apos;ve achieved <span className="font-semibold text-gray-900">{progress}%</span> of your current potential
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* Academic Milestones */}
                <Card className="border-0 shadow-xl bg-white/90 backdrop-blur-lg border border-gray-200">
                  <CardHeader className="bg-gradient-to-r from-gray-800 to-black text-white rounded-t-lg">
                    <div className="flex items-center gap-3">
                      <Award className="h-6 w-6" />
                      <div>
                        <CardTitle className="text-xl">Academic Milestones</CardTitle>
                        <CardDescription className="text-gray-300">
                          Your learning journey highlights
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg border border-blue-200">
                        <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                          <span className="text-white text-sm font-bold">1</span>
                        </div>
                        <div>
                          <p className="font-medium text-blue-900 text-sm">Current GPA Level</p>
                          <p className="text-xs text-blue-700">{performanceLevel.level}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-green-50 to-green-100 rounded-lg border border-green-200">
                        <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                          <span className="text-white text-sm font-bold">2</span>
                        </div>
                        <div>
                          <p className="font-medium text-green-900 text-sm">Progress Rate</p>
                          <p className="text-xs text-green-700">{progress}% of maximum potential</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-purple-50 to-purple-100 rounded-lg border border-purple-200">
                        <div className="w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center">
                          <span className="text-white text-sm font-bold">3</span>
                        </div>
                        <div>
                          <p className="font-medium text-purple-900 text-sm">Trend Direction</p>
                          <p className="text-xs text-purple-700">
                            {isImproving ? 'Improving 📈' : gpaTrend.length > 1 ? 'Stable →' : 'Starting Journey 🚀'}
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-orange-50 to-orange-100 rounded-lg border border-orange-200">
                        <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center">
                          <span className="text-white text-sm font-bold">4</span>
                        </div>
                        <div>
                          <p className="font-medium text-orange-900 text-sm">Next Goal</p>
                          <p className="text-xs text-orange-700">
                            {cumulativeGPA < 4.0 ? `Reach ${(cumulativeGPA + 0.5).toFixed(1)}+ GPA` : 'Maintain Excellence'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </StudentLayout>
    </ProtectedRoute>
  )
}