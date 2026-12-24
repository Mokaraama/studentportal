"use client"

import { useState, useEffect } from "react"
// import { useAppSelector } from "@/redux/hooks"
// import { ProtectedRoute } from "@/components/protected-route"
// import { SuperadminLayout } from "@/components/superadmin-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Users, Shield, Building2, Activity, MessageSquare } from "lucide-react"
import Link from "next/link"
import { useAppSelector } from "@/redux/hooks"
import { ProtectedRoute } from "@/components/protected-route"
import { SuperadminLayout } from "@/components/superadmin-layout"
import { apiClient } from "@/lib/api/client"
// import { apiClient } from "@/lib/api/client"


interface Stats {
  totalStudents: number;
  totalAdmins: number;
  totalFaculties: number;
  systemHealth: number;
  activeUsers: number;
  facultyCounts: {
    FCIT: number;
    FBM: number;
    FSS: number;
    FHS: number;
  };
}

interface AdminMessage {
  conversationId: string;
  count: number;
  lastMessageAt: Date;
  adminName: string;
  adminEmail: string;
}

export default function SuperadminDashboardPage() {
  const { user } = useAppSelector((state) => state.auth)
  const [stats, setStats] = useState<Stats>({
    totalStudents: 0,
    totalAdmins: 0,
    totalFaculties: 0,
    systemHealth: 0,
    activeUsers: 0,
    facultyCounts: {
      FCIT: 0,
      FBM: 0,
      FSS: 0,
      FHS: 0,
    },
  })
  const [adminMessages, setAdminMessages] = useState<AdminMessage[]>([])
  const [totalAdminUnread, setTotalAdminUnread] = useState(0)

  useEffect(() => {
    async function fetchStats() {
      try {
        const response = await apiClient.get<Stats>("/api/superadmin/stats")
        if (response.success && response.data) {
          setStats(response.data)
        } else {
          // Handle case where API call is successful but no data is returned
          console.warn("Stats data not found in API response.");
        }
      } catch {
        console.error("Failed to fetch stats:")
        // Optionally, set some default/error state for stats
      }
    }

    async function fetchAdminMessages() {
      try {
        const response = await apiClient.get<{ 
          totalUnread: number; 
          conversationsWithUnread: AdminMessage[] 
        }>("/api/admin-superadmin/unread-count")
        
        if (response.success && response.data) {
          setTotalAdminUnread(response.data.totalUnread)
          setAdminMessages(response.data.conversationsWithUnread)
        }
      } catch (error) {
        console.error("Failed to fetch admin messages:", error)
      }
    }

    fetchStats()
    fetchAdminMessages()
  }, [])

  return (
    <ProtectedRoute allowedRoles={["SUPERADMIN"]}>
      <SuperadminLayout>
        <div className="space-y-6">
          {/* Welcome Section */}
          <div>
            <h1 className="text-3xl font-bold text-foreground">System Overview</h1>
            <p className="text-muted-foreground">Welcome back, {user?.name}</p>
          </div>

          {/* Stats Grid */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Students</CardTitle>
                <Users className="h-4 w-4 text-accent" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{stats.totalStudents}</div>
                <p className="text-xs text-muted-foreground">{stats.totalStudents} in system</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Admins</CardTitle>
                <Shield className="h-4 w-4 text-accent" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{stats.totalAdmins}</div>
                <p className="text-xs text-muted-foreground">System administrators</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Faculties</CardTitle>
                <Building2 className="h-4 w-4 text-accent" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{stats.totalFaculties}</div>
                <p className="text-xs text-muted-foreground">FCIT, FBM, FSS, FHS</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">System Health</CardTitle>
                <Activity className="h-4 w-4 text-accent" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{stats.systemHealth}%</div>
                <p className="text-xs text-muted-foreground">All systems operational</p>
              </CardContent>
            </Card>
          </div>

          {/* Admin Messages */}
          <Card>
            <CardHeader>
              <CardTitle>Admin Messages</CardTitle>
              <CardDescription>Recent messages from administrators</CardDescription>
            </CardHeader>
            <CardContent>
              {totalAdminUnread > 0 ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-muted-foreground">
                      {totalAdminUnread} unread message{totalAdminUnread !== 1 ? 's' : ''}
                    </p>
                    <Link href="/superadmin/helpdesk">
                      <Button variant="outline" size="sm">
                        <MessageSquare className="mr-2 h-4 w-4" />
                        View Messages
                      </Button>
                    </Link>
                  </div>
                  <div className="space-y-2">
                    {adminMessages.slice(0, 3).map((message) => (
                      <div key={message.conversationId} className="flex items-center justify-between p-3 rounded-lg border border-border">
                        <div className="flex-1">
                          <p className="text-sm font-medium text-foreground">{message.adminName}</p>
                          <p className="text-xs text-muted-foreground">{message.adminEmail}</p>
                        </div>
                        <div className="text-right">
                          <span className="inline-flex items-center rounded-full bg-destructive px-2 py-1 text-xs font-medium text-destructive-foreground">
                            {message.count}
                          </span>
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(message.lastMessageAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <MessageSquare className="mx-auto h-12 w-12 text-muted-foreground mb-3" />
                  <p className="text-sm text-muted-foreground">No new messages from administrators</p>
                  <Link href="/superadmin/helpdesk">
                    <Button variant="outline" size="sm" className="mt-3">
                      View All Messages
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>System management tasks</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <Link href="/superadmin/admins">
                  <Button variant="outline" className="w-full justify-start bg-transparent">
                    <Shield className="mr-2 h-4 w-4" />
                    Manage Admins
                  </Button>
                </Link>
                <Link href="/superadmin/students">
                  <Button variant="outline" className="w-full justify-start bg-transparent">
                    <Users className="mr-2 h-4 w-4" />
                    View All Students
                  </Button>
                </Link>
                <Link href="/superadmin/faculties">
                  <Button variant="outline" className="w-full justify-start bg-transparent">
                    <Building2 className="mr-2 h-4 w-4" />
                    Manage Faculties
                  </Button>
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>System Activity</CardTitle>
                <CardDescription>Recent system events</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-foreground">System running smoothly</p>
                      <p className="text-xs text-muted-foreground">No critical events</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Faculty Overview */}
          <Card>
            <CardHeader>
              <CardTitle>Faculty Distribution</CardTitle>
              <CardDescription>Student enrollment by faculty</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-4">
                <div className="rounded-lg border border-border p-4">
                  <p className="text-sm font-medium text-muted-foreground">FCIT</p>
                  <p className="text-2xl font-bold text-foreground">{stats.facultyCounts.FCIT}</p>
                  <p className="text-xs text-muted-foreground">Computing & IT</p>
                </div>
                <div className="rounded-lg border border-border p-4">
                  <p className="text-sm font-medium text-muted-foreground">FBM</p>
                  <p className="text-2xl font-bold text-foreground">{stats.facultyCounts.FBM}</p>
                  <p className="text-xs text-muted-foreground">Business Management</p>
                </div>
                <div className="rounded-lg border border-border p-4">
                  <p className="text-sm font-medium text-muted-foreground">FSS</p>
                  <p className="text-2xl font-bold text-foreground">{stats.facultyCounts.FSS}</p>
                  <p className="text-xs text-muted-foreground">Social Sciences</p>
                </div>
                <div className="rounded-lg border border-border p-4">
                  <p className="text-sm font-medium text-muted-foreground">FHS</p>
                  <p className="text-2xl font-bold text-foreground">{stats.facultyCounts.FHS}</p>
                  <p className="text-xs text-muted-foreground">Health Sciences</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </SuperadminLayout>
    </ProtectedRoute>
  )
}
