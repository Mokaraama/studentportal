"use client"

import { useState, useEffect } from "react"
import { toast } from "sonner"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { 
  Users, 
  FileText, 
  Bell, 
  BookOpen, 
  Award, 
  GraduationCap,
  TrendingUp,
  Activity,
  Calendar,
  ArrowUpRight,
  RefreshCw, 
  Maximize2, 
  Minimize2,
  UserPlus,
  Upload,
  MessageSquare,
  Settings,
  ChevronRight,
  Sparkles,
  LineChart,
  PieChart as PieChartIcon,
  BarChart3
} from "lucide-react"
import Link from "next/link"
import { AdminLayout } from "@/components/admin-layout"
import { apiClient } from "@/lib/api/client"
import { ProtectedRoute } from "@/components/protected-route"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, RadialBarChart, RadialBar, Legend } from "recharts"

// Default data structure to prevent crashes
const defaultDashboardData = {
  stats: {
    totalStudents: 0,
    activeStudents: 0,
    scholarshipStudents: 0,
    totalResults: 0,
    pendingNotifications: 0,
    averagePassRate: 0,
  },
  recentCourses: [],
  performance: {
    averageExamScore: 0,
    averageCourseworkScore: 0,
    totalResults: 0,
  },
}

type Course = {
  id: string
  code: string
  name: string
  semester: number
  credits: number
  faculty: string
  registrations: number
}

type DashboardData = {
  stats: {
    totalStudents: number
    activeStudents: number
    scholarshipStudents: number
    totalResults: number
    pendingNotifications: number
    averagePassRate: number
  }
  recentCourses: Course[]
  performance: {
    averageExamScore: number
    averageCourseworkScore: number
    totalResults: number
  }
}

type Faculty = {
  id: string
  code: string
  name: string
  displayName: string
}

export default function AdminDashboardPage() {
  const [dashboardData, setDashboardData] = useState<DashboardData>(defaultDashboardData)
  const [loading, setLoading] = useState(true)
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [facultiesLoading, setFacultiesLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isFullScreen, setIsFullScreen] = useState(false)
  
  const [todayString] = useState<string>(new Date().toLocaleDateString(undefined, { 
    weekday: "long", 
    year: "numeric", 
    month: "long", 
    day: "numeric" 
  }))

  const fetchDashboardData = async () => {
    setLoading(true)
    setError(null)

    try {
      const response = await apiClient.get<DashboardData>("/api/admin/dashboard")

      if (response.success && response.data) {
        setDashboardData({
          stats: {
            ...defaultDashboardData.stats,
            ...response.data.stats,
          },
          recentCourses: response.data.recentCourses || [],
          performance: {
            ...defaultDashboardData.performance,
            ...response.data.performance,
          },
        })
      } else {
        throw new Error(response.error?.message || "Failed to load dashboard")
      }
    } catch (err) {
      console.error("Dashboard fetch error:", err)
      setError(err instanceof Error ? err.message : "Failed to load dashboard")
      toast.error("Failed to load dashboard data")
    } finally {
      setLoading(false)
    }
  }

  const fetchFaculties = async () => {
    setFacultiesLoading(true)
    try {
      const response = await fetch("/api/public/faculties")
      const data = await response.json()

      if (data.success) {
        setFaculties(data.data || [])
      } else {
        console.warn("Failed to fetch faculties:", data.error)
      }
    } catch (err) {
      console.error("Faculties fetch error:", err)
    } finally {
      setFacultiesLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboardData()
    fetchFaculties()
  }, [])

  const toggleFullScreen = () => {
    setIsFullScreen(!isFullScreen)
  }

  const formatNumber = (value: number | undefined): string => {
    return (value ?? 0).toLocaleString()
  }

  const facultyCounts = (() => {
    const counts: Record<string, number> = {}
    for (const c of dashboardData.recentCourses) {
      const key = c.faculty || "Other"
      counts[key] = (counts[key] || 0) + 1
    }
    const entries = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
    if (entries.length === 0) {
      return [
        { name: "Computing", value: 2487, color: "#3b82f6" },
        { name: "Business", value: 1823, color: "#10b981" },
        { name: "Engineering", value: 1462, color: "#f59e0b" },
        { name: "Science", value: 957, color: "#8b5cf6" },
        { name: "Other", value: 542, color: "#ef4444" },
      ]
    }
    const colors = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444"]
    return entries.map(([name, value], i) => ({ 
      name, 
      value,
      color: colors[i % colors.length]
    }))
  })()

  const performanceData = [
    { month: "Jan", score: 72 },
    { month: "Feb", score: 75 },
    { month: "Mar", score: 78 },
    { month: "Apr", score: 82 },
    { month: "May", score: 85 },
    { month: "Jun", score: 88 },
    { month: "Jul", score: 86 },
    { month: "Aug", score: 84 },
  ]

  const enrollmentData = facultyCounts.slice(0, 4)
  
  const performanceChartConfig = {
    score: {
      label: "Score",
      color: "hsl(var(--primary))",
    },
  } satisfies ChartConfig

  const facultyChartConfig = {
    value: {
      label: "Students",
    },
  } satisfies ChartConfig

  const enrollmentChartConfig = {
    value: {
      label: "Students",
    },
  } satisfies ChartConfig

  const quickActions = [
    { 
      icon: UserPlus, 
      title: "Add Student", 
      description: "Register new students", 
      href: "/admin/students",
      color: "bg-gradient-to-br from-blue-500 to-cyan-400",
      variant: "blue"
    },
    { 
      icon: Upload, 
      title: "Upload Results", 
      description: "Process exam results", 
      href: "/admin/results",
      color: "bg-gradient-to-br from-emerald-500 to-green-400",
      variant: "green"
    },
    { 
      icon: MessageSquare, 
      title: "Send Notifications", 
      description: "Communicate with students", 
      href: "/admin/notifications",
      color: "bg-gradient-to-br from-purple-500 to-pink-400",
      variant: "purple"
    },
    { 
      icon: BookOpen, 
      title: "Manage Courses", 
      description: "Course catalog", 
      href: "/admin/courses",
      color: "bg-gradient-to-br from-amber-500 to-orange-400",
      variant: "amber"
    },
  ]

  const stats = [
    {
      title: "Total Students",
      value: formatNumber(dashboardData.stats.totalStudents),
      change: "+12.5%",
      icon: Users,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
      gradient: "from-blue-500 to-cyan-500",
    },
    {
      title: "Scholarships",
      value: formatNumber(dashboardData.stats.scholarshipStudents),
      change: "+8.2%",
      icon: Award,
      color: "text-emerald-500",
      bgColor: "bg-emerald-500/10",
      gradient: "from-emerald-500 to-green-500",
    },
    {
      title: "Results Uploaded",
      value: formatNumber(dashboardData.stats.totalResults),
      change: "+23.1%",
      icon: FileText,
      color: "text-purple-500",
      bgColor: "bg-purple-500/10",
      gradient: "from-purple-500 to-pink-500",
    },
    {
      title: "Notifications",
      value: formatNumber(dashboardData.stats.pendingNotifications),
      change: "+5.3%",
      icon: Bell,
      color: "text-amber-500",
      bgColor: "bg-amber-500/10",
      gradient: "from-amber-500 to-orange-500",
    },
  ]

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={["ADMIN", "SUPERADMIN"]}>
        <AdminLayout>
          <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
            <div className="relative">
              <div className="w-16 h-16 border-4 border-primary/30 rounded-full"></div>
              <div className="absolute top-0 left-0 w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
              <Sparkles className="absolute -top-2 -right-2 h-6 w-6 text-primary animate-pulse" />
            </div>
            <div className="text-center space-y-2">
              <p className="text-lg font-semibold text-foreground">Loading Dashboard</p>
              <p className="text-sm text-muted-foreground">Preparing your analytics...</p>
            </div>
          </div>
        </AdminLayout>
      </ProtectedRoute>
    )
  }

  if (error) {
    return (
      <ProtectedRoute allowedRoles={["ADMIN", "SUPERADMIN"]}>
        <AdminLayout>
          <div className="flex flex-col items-center justify-center min-h-[400px] gap-6 p-6">
            <div className="w-20 h-20 rounded-full bg-destructive/10 flex items-center justify-center">
              <Bell className="h-10 w-10 text-destructive" />
            </div>
            <div className="text-center space-y-2">
              <p className="text-xl font-bold text-foreground">Failed to load dashboard</p>
              <p className="text-sm text-muted-foreground max-w-md">{error}</p>
            </div>
            <Button 
              onClick={fetchDashboardData} 
              className="gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600"
            >
              <RefreshCw className="h-4 w-4" />
              Try Again
            </Button>
          </div>
        </AdminLayout>
      </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute allowedRoles={["ADMIN", "SUPERADMIN"]}>
      <AdminLayout>
        <div className={`${isFullScreen ? "fixed inset-0 z-50 overflow-auto bg-background" : "min-h-screen"}`}>
          {/* Header with Gradient */}
          <div className="relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent" />
            <div className="relative border-b">
              <div className="container mx-auto px-6 py-6">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-gradient-to-br from-primary to-primary/70 shadow-lg">
                        <Sparkles className="h-6 w-6 text-white" />
                      </div>
                      <div>
                        <h1 className="text-3xl font-bold text-foreground bg-clip-text bg-gradient-to-r from-primary to-primary/70">
                          Admin Dashboard
                        </h1>
                        <div className="flex items-center gap-2 mt-1">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          <p className="text-sm text-muted-foreground">{todayString}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchDashboardData}
                      disabled={loading}
                      className="gap-2 rounded-xl border-2 hover:border-primary/50 transition-all"
                    >
                      <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                      Refresh
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={toggleFullScreen}
                      className="gap-2 rounded-xl border-2 hover:border-primary/50 transition-all"
                    >
                      {isFullScreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                      {isFullScreen ? "Exit" : "Fullscreen"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="container mx-auto p-6 space-y-8">
            {/* Stats Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {stats.map((stat, index) => (
                <Card 
                  key={index} 
                  className="relative overflow-hidden border-2 hover:border-primary/30 transition-all duration-300 hover:shadow-xl group rounded-2xl"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-background to-card opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <CardHeader className="pb-2 relative z-10">
                    <div className="flex items-center justify-between">
                      <div className={`p-3 rounded-xl ${stat.bgColor}`}>
                        <stat.icon className={`h-6 w-6 ${stat.color}`} />
                      </div>
                      <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-0">
                        <TrendingUp className="h-3 w-3 mr-1" />
                        {stat.change}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="relative z-10">
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                      <div className="flex items-baseline gap-2">
                        <h3 className="text-3xl font-bold text-foreground">{stat.value}</h3>
                        <ArrowUpRight className="h-5 w-5 text-emerald-500" />
                      </div>
                      <div className="h-1 w-full bg-muted rounded-full overflow-hidden">
                        <div 
                          className={`h-full bg-gradient-to-r ${stat.gradient} rounded-full`}
                          style={{ width: `${Math.min(100, (parseInt(stat.value.replace(/,/g, '')) / 1000) * 10)}%` }}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Quick Actions & Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Quick Actions */}
              <Card className="lg:col-span-1 border-2 rounded-2xl overflow-hidden">
                <CardHeader className="pb-4 border-b">
                  <CardTitle className="text-xl font-bold flex items-center gap-2">
                    <Activity className="h-5 w-5 text-primary" />
                    Quick Actions
                  </CardTitle>
                  <CardDescription>Frequent administrative tasks</CardDescription>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  {quickActions.map((action, index) => (
                    <Link
                      key={index}
                      href={action.href}
                      className="group block"
                    >
                      <div className="flex items-center gap-4 p-4 rounded-xl border-2 hover:border-primary/30 hover:bg-primary/5 transition-all duration-300">
                        <div className={`${action.color} p-3 rounded-xl text-white`}>
                          <action.icon className="h-6 w-6" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                            {action.title}
                          </h4>
                          <p className="text-sm text-muted-foreground truncate">
                            {action.description}
                          </p>
                        </div>
                        <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                      </div>
                    </Link>
                  ))}
                </CardContent>
              </Card>

              {/* Performance Chart */}
              <Card className="lg:col-span-2 border-2 rounded-2xl overflow-hidden">
                <CardHeader className="pb-4 border-b">
                  <CardTitle className="text-xl font-bold flex items-center gap-2">
                    <LineChart className="h-5 w-5 text-primary" />
                    Performance Trend
                  </CardTitle>
                  <CardDescription>Average exam scores over time</CardDescription>
                </CardHeader>
                <CardContent className="p-4">
                  <div className="h-64">
                    <ChartContainer config={performanceChartConfig} className="h-full w-full">
                      <BarChart data={performanceData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="oklch(var(--muted))" />
                        <XAxis 
                          dataKey="month" 
                          stroke="oklch(var(--muted-foreground))"
                          fontSize={12}
                        />
                        <YAxis 
                          stroke="oklch(var(--muted-foreground))"
                          fontSize={12}
                        />
                        <ChartTooltip 
                          content={<ChartTooltipContent className="rounded-xl border-2 shadow-lg" />}
                        />
                        <Bar 
                          dataKey="score" 
                          radius={[8, 8, 0, 0]}
                          className="fill-primary"
                        >
                          {performanceData.map((entry, index) => (
                            <Cell key={`cell-${index}`} className="fill-primary hover:fill-primary/80 transition-colors" />
                          ))}
                        </Bar>
                      </BarChart>
                    </ChartContainer>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Recent Courses & Faculty Distribution */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Recent Courses */}
              <Card className="lg:col-span-2 border-2 rounded-2xl overflow-hidden">
                <CardHeader className="pb-4 border-b">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-xl font-bold flex items-center gap-2">
                        <BookOpen className="h-5 w-5 text-primary" />
                        Recent Courses
                      </CardTitle>
                      <CardDescription>Latest created or updated courses</CardDescription>
                    </div>
                    <Button asChild size="sm" className="rounded-xl">
                      <Link href="/admin/courses">
                        View All
                        <ChevronRight className="h-4 w-4 ml-1" />
                      </Link>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  {dashboardData.recentCourses.length === 0 ? (
                    <div className="text-center py-12 px-4">
                      <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                        <BookOpen className="h-8 w-8 text-primary" />
                      </div>
                      <p className="text-lg font-semibold text-foreground mb-2">No courses found</p>
                      <p className="text-sm text-muted-foreground">Newly created courses will appear here</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-border">
                      {dashboardData.recentCourses.map((course, index) => (
                        <div
                          key={course.id}
                          className="group p-4 hover:bg-primary/5 transition-all duration-300"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-3 mb-2">
                                <div className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                                  {course.code}
                                </div>
                                <Badge variant="outline" className="rounded-full">
                                  Sem {course.semester}
                                </Badge>
                              </div>
                              <h4 className="font-semibold text-foreground mb-1 truncate">
                                {course.name}
                              </h4>
                              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                <span>{course.credits} credits</span>
                                <span>•</span>
                                <span>{course.faculty}</span>
                              </div>
                            </div>
                            <div className="ml-4">
                              <div className="text-center">
                                <div className="text-2xl font-bold text-primary mb-1">
                                  {course.registrations}
                                </div>
                                <div className="text-xs text-muted-foreground">Registrations</div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Faculty Distribution */}
              <Card className="border-2 rounded-2xl overflow-hidden">
                <CardHeader className="pb-4 border-b">
                  <CardTitle className="text-xl font-bold flex items-center gap-2">
                    <PieChartIcon className="h-5 w-5 text-primary" />
                    Faculty Distribution
                  </CardTitle>
                  <CardDescription>Students by faculty</CardDescription>
                </CardHeader>
                <CardContent className="p-4">
                  <div className="h-64">
                    <ChartContainer config={facultyChartConfig} className="h-full w-full">
                      <PieChart>
                        <Pie
                          data={facultyCounts}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {facultyCounts.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <ChartTooltip 
                          content={<ChartTooltipContent className="rounded-xl border-2 shadow-lg" />}
                        />
                      </PieChart>
                    </ChartContainer>
                  </div>
                  <div className="grid grid-cols-2 gap-3 mt-6">
                    {facultyCounts.map((faculty, index) => (
                      <div key={index} className="flex items-center gap-3 p-3 rounded-xl bg-muted/50">
                        <div 
                          className="w-3 h-3 rounded-full" 
                          style={{ backgroundColor: faculty.color }}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {faculty.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {faculty.value} students
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Faculties List & Enrollment Growth */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Faculties List */}
              <Card className="border-2 rounded-2xl overflow-hidden">
                <CardHeader className="pb-4 border-b">
                  <CardTitle className="text-xl font-bold flex items-center gap-2">
                    <GraduationCap className="h-5 w-5 text-primary" />
                    All Faculties
                  </CardTitle>
                  <CardDescription>Complete list of university faculties</CardDescription>
                </CardHeader>
                <CardContent className="p-4">
                  {facultiesLoading ? (
                    <div className="flex items-center justify-center py-8 gap-3">
                      <RefreshCw className="h-5 w-5 animate-spin text-primary" />
                      <span className="text-muted-foreground">Loading faculties...</span>
                    </div>
                  ) : faculties.length === 0 ? (
                    <div className="text-center py-8">
                      <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-foreground font-medium mb-1">No faculties found</p>
                      <p className="text-sm text-muted-foreground">Faculties will appear here once added</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {faculties.map((faculty, index) => (
                        <div
                          key={faculty.id}
                          className="group flex items-center justify-between p-4 rounded-xl border-2 hover:border-primary/30 hover:bg-primary/5 transition-all duration-300 cursor-pointer"
                        >
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center">
                              <span className="text-lg font-bold text-primary">
                                {(faculty.code || "").charAt(0)}
                              </span>
                            </div>
                            <div>
                              <h4 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                                {faculty.displayName}
                              </h4>
                              <p className="text-sm text-muted-foreground">
                                Code: {faculty.code}
                              </p>
                            </div>
                          </div>
                          <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Enrollment Growth */}
              <Card className="border-2 rounded-2xl overflow-hidden">
                <CardHeader className="pb-4 border-b">
                  <CardTitle className="text-xl font-bold flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-primary" />
                    Enrollment Growth
                  </CardTitle>
                  <CardDescription>Recent growth by top faculties</CardDescription>
                </CardHeader>
                <CardContent className="p-4">
                  <div className="h-64">
                    <ChartContainer config={enrollmentChartConfig} className="h-full w-full">
                      <BarChart data={enrollmentData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="oklch(var(--muted))" vertical={false} />
                        <XAxis 
                          dataKey="name" 
                          stroke="oklch(var(--muted-foreground))"
                          fontSize={12}
                        />
                        <YAxis 
                          stroke="oklch(var(--muted-foreground))"
                          fontSize={12}
                        />
                        <ChartTooltip 
                          content={<ChartTooltipContent className="rounded-xl border-2 shadow-lg" />}
                        />
                        <Bar 
                          dataKey="value" 
                          radius={[8, 8, 0, 0]}
                        >
                          {enrollmentData.map((entry, index) => (
                            <Cell 
                              key={`cell-${index}`} 
                              fill={entry.color}
                              className="hover:opacity-80 transition-opacity"
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ChartContainer>
                  </div>
                  <div className="grid grid-cols-2 gap-4 mt-6">
                    {enrollmentData.slice(0, 2).map((faculty, index) => (
                      <div key={index} className="p-4 rounded-xl bg-gradient-to-br from-primary/5 to-primary/10 border">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <div 
                              className="w-3 h-3 rounded-full" 
                              style={{ backgroundColor: faculty.color }}
                            />
                            <span className="font-semibold text-foreground">{faculty.name}</span>
                          </div>
                          <Badge variant="secondary" className="rounded-full">
                            +{Math.round(faculty.value / 100)}%
                          </Badge>
                        </div>
                        <div className="text-2xl font-bold text-foreground">{faculty.value}</div>
                        <div className="text-xs text-muted-foreground">Total students</div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </AdminLayout>
    </ProtectedRoute>
  )
}