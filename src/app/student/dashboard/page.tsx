"use client"

import { useEffect, useState } from "react"
import { ProtectedRoute } from "@/components/protected-route"
import { StudentLayout } from "@/components/student-layout"
import { TrendingUp, Award, BookOpen, Bell, CheckCircle, FileText, Megaphone, Calendar, Users, BarChart3 } from "lucide-react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { apiClient } from "@/lib/api/client"
import { toast } from "sonner"
import { useAppSelector } from "@/redux/hooks"

interface Notification {
  id: string
  title: string
  message: string
  createdAt: string
  type: "RESULT" | "ANNOUNCEMENT" | "OTHER"
}

interface DashboardData {
  totalCourses: number
  currentGPA: number
  completedCredits: number
  totalCredits: number
  unreadNotifications: number
  notifications: Notification[]
}

export default function StudentDashboardPage() {
  const { user } = useAppSelector((state) => state.auth)
  const [loading, setLoading] = useState(true)
  const isUserDataReady = !!user?.studentCode
  const [stats, setStats] = useState({
    totalCourses: 0,
    currentGPA: 0,
    completedCredits: 0,
    totalCredits: 0,
    unreadNotifications: 0,
  })
  const [notifications, setNotifications] = useState<Notification[]>([])

  const clamp = (v: number, min = 0, max = 5) => Math.min(max, Math.max(min, v))

  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        const res = await apiClient.get<DashboardData>("/api/student/dashboard")

        if (mounted && res.success && res.data) {
          setStats(res.data)
          setNotifications(res.data.notifications || [])
        } else if (mounted) {
          toast.error("Failed to load dashboard stats.")
        }
      } catch {
        if (mounted) {
          toast.error("An error occurred while fetching dashboard stats.")
        }
      } finally {
        if (mounted) {
          setLoading(false)
        }
      }
    })()
    return () => {
      mounted = false
    }
  }, [])

  if (loading || !isUserDataReady) {
    return (
      <ProtectedRoute allowedRoles={["STUDENT"]}>
        <StudentLayout>
          <div className="flex items-center justify-center min-h-[60vh]">
            <div className="flex flex-col items-center gap-4">
              <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              <p className="text-lg text-muted-foreground">
                {!isUserDataReady ? "Loading user data..." : "Loading your dashboard..."}
              </p>
            </div>
          </div>
        </StudentLayout>
      </ProtectedRoute>
    )
  }

  const getGPAColor = (gpa: number) => {
    if (gpa >= 4.0) return "text-green-600"
    if (gpa >= 3.0) return "text-blue-600"
    if (gpa >= 2.0) return "text-yellow-600"
    return "text-red-600"
  }

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'RESULT': return <FileText className="h-5 w-5 text-blue-600" />
      case 'ANNOUNCEMENT': return <Megaphone className="h-5 w-5 text-green-600" />
      default: return <Bell className="h-5 w-5 text-purple-600" />
    }
  }

  return (
    <ProtectedRoute allowedRoles={["STUDENT"]}>
      <StudentLayout>
        <div className="space-y-8 animate-fade-in px-1">
          {/* Welcome Header */}
          <div className="bg-gradient-to-r from-blue-600 via-purple-600 to-blue-800 rounded-2xl p-6 text-white shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between">
              <div>
                <h1 className="text-3xl md:text-4xl font-bold mb-2">Welcome back, {user?.name}! 👋</h1>
                <p className="text-blue-100 text-lg">Here&apos;s your academic overview for today</p>
              </div>
              <div className="mt-4 md:mt-0 bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                <p className="text-sm text-blue-100">Academic Status</p>
                <p className="text-xl font-semibold">Active Student</p>
              </div>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
            <Card className="relative overflow-hidden border-0 shadow-lg bg-gradient-to-br from-blue-500 to-blue-600 text-white animate-fade-in hover:scale-105 transition-transform duration-300">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-sm font-medium text-blue-100">Total Courses</CardTitle>
                <div className="bg-white/20 p-2 rounded-lg">
                  <BookOpen className="h-5 w-5" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold mb-1">{stats.totalCourses}</div>
                <p className="text-xs text-blue-100">Active enrollments</p>
              </CardContent>
            </Card> 

            <Card className="relative overflow-hidden border-0 shadow-lg bg-gradient-to-br from-green-500 to-green-600 text-white animate-fade-in hover:scale-105 transition-transform duration-300">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-sm font-medium text-green-100">Current GPA</CardTitle>
                <div className="bg-white/20 p-2 rounded-lg">
                  <Award className="h-5 w-5" />
                </div>
              </CardHeader>
              <CardContent>
                <div className={`text-3xl font-bold mb-1 ${getGPAColor(stats.currentGPA)}`}>
                  {clamp(stats.currentGPA).toFixed(2)}
                  <span className="text-lg text-green-100"> / 5.00</span>
                </div>
                <p className="text-xs text-green-100">Cumulative average</p>
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden border-0 shadow-lg bg-gradient-to-br from-purple-500 to-purple-600 text-white animate-fade-in hover:scale-105 transition-transform duration-300">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-sm font-medium text-purple-100">Completed Credits</CardTitle>
                <div className="bg-white/20 p-2 rounded-lg">
                  <CheckCircle className="h-5 w-5" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold mb-1">{stats.completedCredits}</div>
                <p className="text-xs text-purple-100">Out of {stats.totalCredits} required</p>
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden border-0 shadow-lg bg-gradient-to-br from-orange-500 to-orange-600 text-white animate-fade-in hover:scale-105 transition-transform duration-300">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-sm font-medium text-orange-100">Notifications</CardTitle>
                <div className="bg-white/20 p-2 rounded-lg">
                  <Bell className="h-5 w-5" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold mb-1">{stats.unreadNotifications}</div>
                <p className="text-xs text-orange-100">Unread updates</p>
              </CardContent>
            </Card>
          </div>

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
            {/* Quick Actions - Left Side */}
            <Card className="lg:col-span-1 border-0 shadow-xl animate-fade-in">
              <CardHeader className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-t-lg border-b">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <BarChart3 className="h-6 w-6 text-blue-600" />
                  Quick Actions
                </CardTitle>
                <CardDescription>Access frequently used features</CardDescription>
              </CardHeader>
              <CardContent className="p-4 space-y-3">
                <Button variant="ghost" className="w-full justify-start text-base p-4 h-auto rounded-xl border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-all duration-300" asChild>
                  <Link href="/student/results">
                    <FileText className="mr-3 h-5 w-5 text-blue-600" />
                    <div className="flex flex-col items-start">
                      <span>View Results</span>
                      <span className="text-xs text-muted-foreground">Check your grades</span>
                    </div>
                  </Link>
                </Button>

                <Button variant="ghost" className="w-full justify-start text-base p-4 h-auto rounded-xl border border-gray-200 hover:border-green-300 hover:bg-green-50 transition-all duration-300" asChild>
                  <Link href="/student/courses">
                    <BookOpen className="mr-3 h-5 w-5 text-green-600" />
                    <div className="flex flex-col items-start">
                      <span>My Courses</span>
                      <span className="text-xs text-muted-foreground">View enrolled courses</span>
                    </div>
                  </Link>
                </Button>

                <Button variant="ghost" className="w-full justify-start text-base p-4 h-auto rounded-xl border border-gray-200 hover:border-purple-300 hover:bg-purple-50 transition-all duration-300" asChild>
                  <Link href="/student/notifications">
                    <Bell className="mr-3 h-5 w-5 text-purple-600" />
                    <div className="flex flex-col items-start flex-1">
                      <div className="flex items-center w-full">
                        <span>Notifications</span>
                        {stats.unreadNotifications > 0 && (
                          <Badge variant="destructive" className="ml-auto">
                            {stats.unreadNotifications}
                          </Badge>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">Latest updates</span>
                    </div>
                  </Link>
                </Button>

                <Button variant="ghost" className="w-full justify-start text-base p-4 h-auto rounded-xl border border-gray-200 hover:border-orange-300 hover:bg-orange-50 transition-all duration-300" asChild>
                  <Link href="/student/performance">
                    <TrendingUp className="mr-3 h-5 w-5 text-orange-600" />
                    <div className="flex flex-col items-start">
                      <span>Performance</span>
                      <span className="text-xs text-muted-foreground">Academic analytics</span>
                    </div>
                  </Link>
                </Button>
              </CardContent>
            </Card>

            {/* Recent Activity - Right Side (Full Width on Large Screens) */}
            <Card className="lg:col-span-2 border-0 shadow-xl animate-fade-in">
              <CardHeader className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-t-lg border-b">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <Megaphone className="h-6 w-6 text-purple-600" />
                  Recent Activity
                </CardTitle>
                <CardDescription>Latest updates and notifications</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                {notifications.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Bell className="h-10 w-10 text-gray-400" />
                    </div>
                    <p className="text-lg font-medium text-gray-600 mb-2">No recent activity</p>
                    <p className="text-sm text-gray-500">New notifications will appear here</p>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                    {notifications.map((notification, index) => (
                      <div 
                        key={notification.id} 
                        className="flex items-start gap-4 rounded-xl border border-gray-200 p-4 transition-all hover:shadow-md hover:border-blue-200 hover:bg-blue-50/50 group"
                        style={{ animationDelay: `${index * 100}ms` }}
                      >
                        <div className="flex-shrink-0 mt-1">
                          <div className="bg-white border border-gray-200 rounded-full p-2 group-hover:scale-110 transition-transform duration-300">
                            {getNotificationIcon(notification.type)}
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between mb-2">
                            <p className="font-semibold text-gray-900 text-base leading-tight">
                              {notification.title}
                            </p>
                            <Badge 
                              variant={
                                notification.type === 'RESULT' ? 'default' :
                                notification.type === 'ANNOUNCEMENT' ? 'secondary' : 'outline'
                              }
                              className="flex-shrink-0 ml-2"
                            >
                              {notification.type.toLowerCase()}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600 mb-2 leading-relaxed">
                            {notification.message}
                          </p>
                          <p className="text-xs text-gray-500 flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {new Date(notification.createdAt).toLocaleString('en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Additional Info Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="border-0 shadow-lg bg-gradient-to-br from-indigo-50 to-blue-100 animate-fade-in">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="bg-blue-600 rounded-xl p-3">
                    <Users className="h-8 w-8 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg text-gray-900">Need Help?</h3>
                    <p className="text-sm text-gray-600 mt-1">Contact your academic advisor or visit student services</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-lg bg-gradient-to-br from-amber-50 to-orange-100 animate-fade-in">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="bg-orange-600 rounded-xl p-3">
                    <Calendar className="h-8 w-8 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg text-gray-900">Upcoming Events</h3>
                    <p className="text-sm text-gray-600 mt-1">Check the academic calendar for important dates</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </StudentLayout>
    </ProtectedRoute>
  )
}

// Add custom CSS for animations
const styles = `
  @keyframes fade-in {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  .animate-fade-in {
    animation: fade-in 0.5s ease-out;
  }
`

// Inject styles into the head
if (typeof document !== "undefined") {
  const styleElement = document.createElement("style")
  styleElement.innerHTML = styles
  document.head.appendChild(styleElement)
}