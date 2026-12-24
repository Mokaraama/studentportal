"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Send, Bell, Mail, MessageSquare, Users, GraduationCap, Eye, EyeOff, CheckCircle, AlertCircle, Info } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { apiClient } from "@/lib/api/client"
import { ProtectedRoute } from "@/components/protected-route"
import { AdminLayout } from "@/components/admin-layout"
import { useAppSelector } from "@/redux/hooks"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { NotificationType } from "@prisma/client"
import { Skeleton } from "@/components/ui/skeleton"

interface AdminItem {
  id: string
  name: string
  email: string
  role?: string
}

interface AdminNotification {
  id: string
  title: string
  message: string
  type: NotificationType
  data?: Record<string, unknown> | null
  createdAt: string
  isRead: boolean
}

export default function AdminNotificationsPage() {
  const { toast } = useToast()
  const { role } = useAppSelector((state) => state.auth)
  const [sending, setSending] = useState(false)
  const [audience, setAudience] = useState<"students" | "admins">("students")
  const [admins, setAdmins] = useState<AdminItem[]>([])
  const [selectedAdminEmails, setSelectedAdminEmails] = useState<string[]>([])
  const [loadingAdmins, setLoadingAdmins] = useState(false)
  const [formData, setFormData] = useState({
    type: "GENERAL",
    title: "",
    message: "",
    targetType: "all",
    targetValue: "",
  })

  const [loadingNotifications, setLoadingNotifications] = useState(false)
  const [notificationTab, setNotificationTab] = useState<"unread" | "read">("unread")
  const [unreadNotifications, setUnreadNotifications] = useState<AdminNotification[]>([])
  const [readNotifications, setReadNotifications] = useState<AdminNotification[]>([])

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "RESULT": return <CheckCircle className="h-4 w-4 text-green-500" />
      case "FEE": return <AlertCircle className="h-4 w-4 text-orange-500" />
      case "EVENT": return <Bell className="h-4 w-4 text-blue-500" />
      case "ALERT": return <AlertCircle className="h-4 w-4 text-red-500" />
      default: return <Info className="h-4 w-4 text-gray-500" />
    }
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case "RESULT": return "bg-green-100 text-green-800 border-green-200"
      case "FEE": return "bg-orange-100 text-orange-800 border-orange-200"
      case "EVENT": return "bg-blue-100 text-blue-800 border-blue-200"
      case "ALERT": return "bg-red-100 text-red-800 border-red-200"
      default: return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  useEffect(() => {
    if (role === "SUPERADMIN" && audience === "admins") {
      async function fetchAdmins() {
        setLoadingAdmins(true)
        try {
          const res = await apiClient.get("/api/superadmin/admins")
          if (res.success) {
            setAdmins(res.data as AdminItem[])
          } else {
            setAdmins([])
            toast({ title: "Error", description: "Failed to fetch admins", variant: "destructive" })
          }
        } catch {
          setAdmins([])
          toast({ title: "Error", description: "An unexpected error occurred while fetching admins", variant: "destructive" })
        } finally {
          setLoadingAdmins(false)
        }
      }
      fetchAdmins()
    } else if (role === "ADMIN" && audience === "admins") {
      // ADMIN users should not be able to send to admins, only to students
      setAudience("students")
      toast({ title: "Info", description: "Admins can only send notifications to students", variant: "default" })
    }
  }, [audience, role, toast])

  // Fetch superadmin notifications
  useEffect(() => {
    async function fetchSuperadminNotifications() {
      if (role !== "ADMIN") return // Only for admins
      
      setLoadingNotifications(true)
      try {
        const [unreadRes, readRes] = await Promise.all([
          apiClient.get<{ notifications: AdminNotification[] }>("/api/admin/notifications/superadmin?isRead=false"),
          apiClient.get<{ notifications: AdminNotification[] }>("/api/admin/notifications/superadmin?isRead=true")
        ])
        
        if (unreadRes.success && unreadRes.data) {
          setUnreadNotifications(unreadRes.data.notifications)
        } else {
          setUnreadNotifications([])
        }
        
        if (readRes.success && readRes.data) {
          setReadNotifications(readRes.data.notifications)
        } else {
          setReadNotifications([])
        }
      } catch (error) {
        console.error("Failed to fetch superadmin notifications:", error)
        setUnreadNotifications([])
        setReadNotifications([])
      } finally {
        setLoadingNotifications(false)
      }
    }

    fetchSuperadminNotifications()
  }, [role])

  // Mark notifications as read
  const markNotificationsAsRead = async (notificationIds: string[]) => {
    if (notificationIds.length === 0) return
    
    try {
      await apiClient.put("/api/admin/notifications/superadmin", {
        ids: notificationIds
      })
      // Refresh notifications
      const [unreadRes, readRes] = await Promise.all([
        apiClient.get<{ notifications: AdminNotification[] }>("/api/admin/notifications/superadmin?isRead=false"),
        apiClient.get<{ notifications: AdminNotification[] }>("/api/admin/notifications/superadmin?isRead=true")
      ])
      
      if (unreadRes.success && unreadRes.data) {
        setUnreadNotifications(unreadRes.data.notifications)
      }
      if (readRes.success && readRes.data) {
        setReadNotifications(readRes.data.notifications)
      }
    } catch (error) {
      console.error("Failed to mark notifications as read:", error)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSending(true)

    if (audience === "admins") {
      // Only SUPERADMIN can send to admins
      if (role !== "SUPERADMIN") {
        toast({ title: "Error", description: "Only superadmins can send notifications to admins", variant: "destructive" })
        setSending(false)
        return
      }
      
      // Send to admins
      if (selectedAdminEmails.length === 0) {
        toast({ title: "Error", description: "Select at least one admin", variant: "destructive" })
        setSending(false)
        return
      }
      
      // Send individual notifications to each selected admin
      const adminIds = selectedAdminEmails.map(email => {
        const admin = admins.find(a => a.email === email)
        return admin?.id
      }).filter(Boolean)

      if (adminIds.length === 0) {
        toast({ title: "Error", description: "No valid admin selected", variant: "destructive" })
        setSending(false)
        return
      }

      // Send individual notifications to each selected admin
      const results = await Promise.all(
        adminIds.map(adminId => 
          apiClient.post("/api/admin/notifications/superadmin/create", {
            title: formData.title,
            message: formData.message,

            target: "SINGLE",
            recipientAdminId: adminId
          })
        )
      )

      const response = { success: results.every(r => r.success) }
      const successCount = results.filter(r => r.success).length
      if (response.success) {
        toast({ title: "Success", description: `Notification sent to ${successCount} admin${successCount > 1 ? 's' : ''} successfully` })
        setFormData({ type: "GENERAL", title: "", message: "", targetType: "all", targetValue: "" })
        setSelectedAdminEmails([])
      } else {
        toast({ title: "Error", description: "Failed to send notification", variant: "destructive" })
      }
      setSending(false)
      return
    }

    // Send to students
    const targetMap: Record<string, 'ALL' | 'FACULTY' | 'YEAR' | 'STUDENT'> = {
      all: 'ALL',
      faculty: 'FACULTY',
      year: 'YEAR',
      student: 'STUDENT',
    }

    const payload: Record<string, unknown> = {
      type: formData.type,
      title: formData.title,
      message: formData.message,
      target: targetMap[formData.targetType],
    }

    if (formData.targetType === 'faculty') {
      payload.faculty = (formData.targetValue || '').toUpperCase()
    } else if (formData.targetType === 'year') {
      const yr = parseInt(formData.targetValue, 10)
      if (!Number.isFinite(yr)) {
        toast({ title: 'Error', description: 'Year must be a number', variant: 'destructive' })
        setSending(false)
        return
      }
      payload.year = yr
    } else if (formData.targetType === 'student') {
      payload.recipientStudentCode = formData.targetValue.trim()
    }

    const response = await apiClient.post("/api/admin/notifications", payload)

    if (response.success) {
      toast({
        title: "Success",
        description: "Notification sent successfully",
      })
      setFormData({
        type: "GENERAL",
        title: "",
        message: "",
        targetType: "all",
        targetValue: "",
      })
    } else {
      toast({
        title: "Error",
        description: response.error?.message || "Failed to send notification",
        variant: "destructive",
      })
    }

    setSending(false)
  }

  const currentNotifications = notificationTab === "unread" ? unreadNotifications : readNotifications

  return (
    <ProtectedRoute allowedRoles={["ADMIN", "SUPERADMIN"]}>
      <AdminLayout>
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50/30">
          <div className="container mx-auto py-8 px-6">
            {/* Header */}
            <div className="flex items-center gap-4 mb-8">
              <div className="p-3 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl shadow-lg">
                <Bell className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Notifications</h1>
                <p className="text-gray-600 mt-1">
                  {role === "ADMIN" 
                    ? "Send notifications to students and view messages from superadmins" 
                    : "Send notifications to students or admins"}
                </p>
              </div>
            </div>

            <Tabs defaultValue="send" className="space-y-8">
              <TabsList className="grid w-full max-w-md grid-cols-2 bg-slate-100 rounded-xl p-1">
                <TabsTrigger 
                  value="send" 
                  className="flex items-center gap-2 data-[state=active]:bg-white data-[state=active]:shadow-sm rounded-lg"
                >
                  <Send className="h-4 w-4" />
                  Send Notifications
                </TabsTrigger>
                {role === "ADMIN" && (
                  <TabsTrigger 
                    value="received" 
                    className="flex items-center gap-2 data-[state=active]:bg-white data-[state=active]:shadow-sm rounded-lg relative"
                  >
                    <Mail className="h-4 w-4" />
                    Superadmin Messages
                    {unreadNotifications.length > 0 && (
                      <Badge variant="destructive" className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-xs">
                        {unreadNotifications.length}
                      </Badge>
                    )}
                  </TabsTrigger>
                )}
              </TabsList>

              <TabsContent value="send" className="space-y-6">
                <div className="grid gap-8 lg:grid-cols-3">
                  {/* Notification Form */}
                  <Card className="lg:col-span-2 border-0 shadow-xl bg-white/80 backdrop-blur-lg">
                    <CardHeader className="pb-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-100 rounded-lg">
                          <Send className="h-5 w-5 text-blue-600" />
                        </div>
                        <div>
                          <CardTitle className="text-xl">Create Notification</CardTitle>
                          <CardDescription>Send announcements and updates to your audience</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <form onSubmit={handleSubmit} className="space-y-6">
                        {role === "SUPERADMIN" && (
                          <div className="space-y-3">
                            <Label className="text-sm font-medium">Audience</Label>
                            <div className="grid grid-cols-2 gap-4">
                              <Button
                                type="button"
                                variant={audience === "students" ? "default" : "outline"}
                                onClick={() => setAudience("students")}
                                className="flex items-center gap-2 h-12"
                              >
                                <GraduationCap className="h-4 w-4" />
                                Students
                              </Button>
                              <Button
                                type="button"
                                variant={audience === "admins" ? "default" : "outline"}
                                onClick={() => setAudience("admins")}
                                className="flex items-center gap-2 h-12"
                              >
                                <Users className="h-4 w-4" />
                                Admins
                              </Button>
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-3">
                            <Label htmlFor="type" className="text-sm font-medium">Notification Type</Label>
                            <Select value={formData.type} onValueChange={(value: string) => setFormData({ ...formData, type: value })}>
                              <SelectTrigger id="type" className="h-11">
                                <SelectValue placeholder="Select type" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="GENERAL" className="flex items-center gap-2">
                                  <Info className="h-4 w-4 text-gray-500" />
                                  General
                                </SelectItem>
                                <SelectItem value="RESULT" className="flex items-center gap-2">
                                  <CheckCircle className="h-4 w-4 text-green-500" />
                                  Result
                                </SelectItem>
                                <SelectItem value="FEE" className="flex items-center gap-2">
                                  <AlertCircle className="h-4 w-4 text-orange-500" />
                                  Fee
                                </SelectItem>
                                <SelectItem value="EVENT" className="flex items-center gap-2">
                                  <Bell className="h-4 w-4 text-blue-500" />
                                  Event
                                </SelectItem>
                                <SelectItem value="ALERT" className="flex items-center gap-2">
                                  <AlertCircle className="h-4 w-4 text-red-500" />
                                  Alert
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          {audience === "students" && (
                            <div className="space-y-3">
                              <Label htmlFor="targetType" className="text-sm font-medium">Send To</Label>
                              <Select
                                value={formData.targetType}
                                onValueChange={(value: string) => setFormData({ ...formData, targetType: value })}
                              >
                                <SelectTrigger id="targetType" className="h-11">
                                  <SelectValue placeholder="Select recipients" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="all">All Students</SelectItem>
                                  <SelectItem value="faculty">Specific Faculty</SelectItem>
                                  <SelectItem value="year">Specific Year</SelectItem>
                                  <SelectItem value="student">Individual Student</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                        </div>

                        <div className="space-y-3">
                          <Label htmlFor="title" className="text-sm font-medium">Title</Label>
                          <Input
                            id="title"
                            placeholder="Enter notification title..."
                            value={formData.title}
                            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                            required
                            className="h-11"
                          />
                        </div>

                        <div className="space-y-3">
                          <Label htmlFor="message" className="text-sm font-medium">Message</Label>
                          <Textarea
                            id="message"
                            placeholder="Write your notification message here..."
                            rows={6}
                            value={formData.message}
                            onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                            required
                            className="resize-none"
                          />
                        </div>

                        {audience === "students" && formData.targetType !== "all" && (
                          <div className="space-y-3">
                            <Label htmlFor="targetValue" className="text-sm font-medium">
                              {formData.targetType === "faculty" && "Faculty Code"}
                              {formData.targetType === "year" && "Year"}
                              {formData.targetType === "student" && "Student Code"}
                            </Label>
                            <Input
                              id="targetValue"
                              placeholder={
                                formData.targetType === "faculty"
                                  ? "e.g., FCIT, FBM, FSS, FHS"
                                  : formData.targetType === "year"
                                    ? "e.g., 1, 2, 3, 4"
                                    : "e.g., FCIT/25/M023"
                              }
                              value={formData.targetValue}
                              onChange={(e) => setFormData({ ...formData, targetValue: e.target.value })}
                              required
                              className="h-11"
                            />
                          </div>
                        )}

                        {audience === "admins" && (
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-sm font-medium">Select Admins</Label>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  if (selectedAdminEmails.length === admins.length) {
                                    setSelectedAdminEmails([])
                                  } else {
                                    setSelectedAdminEmails(admins.map(a => a.email))
                                  }
                                }}
                                className="text-xs"
                              >
                                {selectedAdminEmails.length === admins.length ? 'Deselect All' : 'Select All'}
                              </Button>
                            </div>
                            {loadingAdmins ? (
                              <div className="space-y-2">
                                {[1, 2, 3].map(i => (
                                  <div key={i} className="flex items-center space-x-2">
                                    <Skeleton className="h-4 w-4 rounded" />
                                    <Skeleton className="h-4 flex-1" />
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="max-h-64 space-y-3 overflow-y-auto rounded-lg border border-gray-200 bg-gray-50/50 p-4">
                                {admins.length === 0 ? (
                                  <p className="text-sm text-gray-500 text-center py-4">No admins found</p>
                                ) : (
                                  admins.map((admin) => (
                                    <div key={admin.id} className="flex items-center space-x-3 p-2 rounded-lg hover:bg-white transition-colors">
                                      <Checkbox
                                        id={`admin-${admin.id}`}
                                        checked={selectedAdminEmails.includes(admin.email)}
                                        onCheckedChange={(checked) => {
                                          if (checked) {
                                            setSelectedAdminEmails([...selectedAdminEmails, admin.email])
                                          } else {
                                            setSelectedAdminEmails(selectedAdminEmails.filter((e) => e !== admin.email))
                                          }
                                        }}
                                      />
                                      <label htmlFor={`admin-${admin.id}`} className="flex-1 text-sm font-medium leading-none cursor-pointer">
                                        <div className="font-semibold text-gray-900">{admin.name}</div>
                                        <div className="text-gray-600">{admin.email}</div>
                                      </label>
                                    </div>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        <Button 
                          type="submit" 
                          size="lg" 
                          disabled={sending}
                          className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all"
                        >
                          {sending ? (
                            <>
                              <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                              Sending Notification...
                            </>
                          ) : (
                            <>
                              <Send className="mr-2 h-4 w-4" />
                              Send Notification
                            </>
                          )}
                        </Button>
                      </form>
                    </CardContent>
                  </Card>

                  {/* Preview */}
                  <Card className="border-0 shadow-xl bg-white/80 backdrop-blur-lg">
                    <CardHeader className="pb-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-green-100 rounded-lg">
                          <Eye className="h-5 w-5 text-green-600" />
                        </div>
                        <div>
                          <CardTitle className="text-xl">Preview</CardTitle>
                          <CardDescription>How your notification will appear</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="rounded-xl border-2 border-dashed border-gray-200 bg-white p-6 shadow-sm">
                        <div className="mb-4 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getTypeIcon(formData.type)}
                            <Badge variant="outline" className={getTypeColor(formData.type)}>
                              {formData.type || "GENERAL"}
                            </Badge>
                          </div>
                          <span className="text-xs text-gray-500">Now</span>
                        </div>
                        <h3 className="mb-3 text-lg font-semibold text-gray-900">
                          {formData.title || "Notification Title"}
                        </h3>
                        <p className="text-gray-600 leading-relaxed whitespace-pre-wrap">
                          {formData.message || "Your notification message will appear here. This is how students will see your message."}
                        </p>
                        <div className="mt-4 pt-4 border-t border-gray-200">
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <Users className="h-3 w-3" />
                            <span>
                              {audience === "students" 
                                ? `To: ${formData.targetType === "all" ? "All Students" : formData.targetType}`
                                : `To: ${selectedAdminEmails.length} Admin${selectedAdminEmails.length !== 1 ? 's' : ''}`
                              }
                            </span>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              {role === "ADMIN" && (
                <TabsContent value="received" className="space-y-6">
                  <Card className="border-0 shadow-xl bg-white/80 backdrop-blur-lg">
                    <CardHeader className="pb-4">
                      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-purple-100 rounded-lg">
                            <MessageSquare className="h-5 w-5 text-purple-600" />
                          </div>
                          <div>
                            <CardTitle className="text-xl">Messages from Superadmin</CardTitle>
                            <CardDescription>Notifications and messages sent to you by superadmins</CardDescription>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant={notificationTab === "unread" ? "default" : "outline"}
                            size="sm"
                            onClick={() => setNotificationTab("unread")}
                            className="relative"
                          >
                            <Eye className="h-4 w-4 mr-2" />
                            Unread
                            {unreadNotifications.length > 0 && (
                              <Badge variant="destructive" className="ml-2">
                                {unreadNotifications.length}
                              </Badge>
                            )}
                          </Button>
                          <Button
                            variant={notificationTab === "read" ? "default" : "outline"}
                            size="sm"
                            onClick={() => setNotificationTab("read")}
                          >
                            <EyeOff className="h-4 w-4 mr-2" />
                            Read
                            {readNotifications.length > 0 && (
                              <Badge variant="outline" className="ml-2">
                                {readNotifications.length}
                              </Badge>
                            )}
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {loadingNotifications ? (
                        <div className="space-y-4">
                          {[1, 2, 3].map(i => (
                            <div key={i} className="p-6 border border-gray-200 rounded-lg">
                              <Skeleton className="h-6 w-3/4 mb-2" />
                              <Skeleton className="h-4 w-1/4 mb-4" />
                              <Skeleton className="h-4 w-full mb-2" />
                              <Skeleton className="h-4 w-2/3" />
                            </div>
                          ))}
                        </div>
                      ) : currentNotifications.length === 0 ? (
                        <div className="text-center py-12">
                          <MessageSquare className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                          <p className="text-gray-500 text-lg font-medium mb-2">
                            No {notificationTab === "unread" ? "unread" : "read"} messages
                          </p>
                          <p className="text-gray-400">
                            {notificationTab === "unread" 
                              ? "You're all caught up! No unread messages from superadmins."
                              : "No read messages to display."
                            }
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {notificationTab === "unread" && unreadNotifications.length > 0 && (
                            <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border border-blue-200">
                              <p className="text-sm text-blue-800">
                                {unreadNotifications.length} unread notification{unreadNotifications.length !== 1 ? 's' : ''}
                              </p>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => markNotificationsAsRead(unreadNotifications.map(n => n.id))}
                                className="text-blue-800 border-blue-300 hover:bg-blue-100"
                              >
                                Mark all as read
                              </Button>
                            </div>
                          )}
                          {currentNotifications.map((notif) => (
                            <Card key={notif.id} className="hover:shadow-md transition-all duration-200 border-l-4 border-l-blue-500">
                              <CardContent className="p-6">
                                <div className="flex items-start justify-between mb-4">
                                  <div className="flex-1">
                                    <div className="flex items-center gap-3 mb-2">
                                      <h3 className="text-lg font-semibold text-gray-900">{notif.title}</h3>
                                      <div className="flex items-center gap-2">
                                        <Badge variant="outline" className={getTypeColor(notif.type)}>
                                          {getTypeIcon(notif.type)}
                                          {notif.type}
                                        </Badge>
                                        {!notif.isRead && (
                                          <Badge variant="destructive" className="animate-pulse">
                                            New
                                          </Badge>
                                        )}
                                      </div>
                                    </div>
                                    <div className="text-sm text-gray-500 mb-3">
                                      {new Date(notif.createdAt).toLocaleString('en-US', {
                                        year: 'numeric',
                                        month: 'short',
                                        day: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit'
                                      })}
                                    </div>
                                  </div>
                                  {!notif.isRead && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => markNotificationsAsRead([notif.id])}
                                      className="text-blue-600 hover:text-blue-800 hover:bg-blue-50"
                                    >
                                      Mark as read
                                    </Button>
                                  )}
                                </div>
                                <div className="text-gray-700 leading-relaxed whitespace-pre-wrap mb-4">
                                  {notif.message}
                                </div>
                                {notif.data && Object.keys(notif.data).length > 0 && (
                                  <div className="mt-4 pt-4 border-t border-gray-200">
                                    <div className="text-sm font-semibold text-gray-900 mb-3 uppercase tracking-wide">
                                      Additional Information
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                                      <div className="space-y-2 text-sm">
                                        {Object.entries(notif.data).map(([key, value]) => (
                                          <div key={key} className="flex items-start gap-3">
                                            <span className="font-medium text-gray-700 min-w-[120px] capitalize">
                                              {key.replace(/([A-Z])/g, ' $1').trim()}:
                                            </span>
                                            <span className="text-gray-900 flex-1 font-mono text-xs bg-white px-2 py-1 rounded border">
                                              {typeof value === 'object' && value !== null 
                                                ? JSON.stringify(value, null, 2)
                                                : String(value)
                                              }
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              )}
            </Tabs>
          </div>
        </div>
      </AdminLayout>
    </ProtectedRoute>
  )
}