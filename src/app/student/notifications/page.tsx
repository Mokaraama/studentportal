"use client"

import { useEffect } from "react"
import { Bell, CheckCircle, MessageSquare, AlertCircle, Info, Award } from 'lucide-react'
import { formatDistanceToNow } from "date-fns"
import { useAppDispatch, useAppSelector } from "@/redux/hooks"
import { markAsRead, setLoading, setNotifications } from "@/redux/slices/notificationsSlice"
import { apiClient } from "@/lib/api/client"
import { ProtectedRoute } from "@/components/protected-route"
import { StudentLayout } from "@/components/student-layout"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import type { NotificationType } from "@prisma/client"

interface ApiNotification {
  id: string
  type: NotificationType
  title: string
  message: string
  isRead: boolean
  createdAt: string
  data?: Record<string, unknown>
  createdBy?: {
    admin?: {
      name: string
    }
    email?: string
  }
}

interface ReduxNotification {
  id: string
  type: NotificationType
  title: string
  message: string
  isRead: boolean
  createdAt: string
  data?: Record<string, unknown>
  createdByName?: string
}

interface NotificationsResponse {
  success: boolean
  data?: ApiNotification[]
  error?: string
}

const getNotificationIcon = (type: NotificationType) => {
  switch (type) {
    case 'RESULT':
      return <Award className="h-4 w-4" />
    case 'EVENT':
      return <MessageSquare className="h-4 w-4" />
    case 'ALERT':
      return <AlertCircle className="h-4 w-4" />
    case 'FEE':
      return <Info className="h-4 w-4" />
    case 'GENERAL':
      return <Bell className="h-4 w-4" />
    default:
      return <Info className="h-4 w-4" />
  }
}

const getNotificationBgColor = (type: NotificationType) => {
  switch (type) {
    case 'RESULT':
      return 'bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 border-green-200 dark:border-green-800'
    case 'EVENT':
      return 'bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-950/30 dark:to-cyan-950/30 border-blue-200 dark:border-blue-800'
    case 'ALERT':
      return 'bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-950/30 dark:to-orange-950/30 border-red-200 dark:border-red-800'
    case 'FEE':
      return 'bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-950/30 dark:to-yellow-950/30 border-amber-200 dark:border-amber-800'
    case 'GENERAL':
      return 'bg-gradient-to-br from-gray-50 to-slate-50 dark:from-gray-950/30 dark:to-slate-950/30 border-gray-200 dark:border-gray-800'
    default:
      return 'bg-gradient-to-br from-gray-50 to-slate-50 dark:from-gray-950/30 dark:to-slate-950/30 border-gray-200 dark:border-gray-800'
  }
}

const getIconBgColor = (type: NotificationType) => {
  switch (type) {
    case 'RESULT':
      return 'bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-400'
    case 'EVENT':
      return 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-400'
    case 'ALERT':
      return 'bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-400'
    case 'FEE':
      return 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-400'
    case 'GENERAL':
      return 'bg-gray-100 dark:bg-gray-900/50 text-gray-700 dark:text-gray-400'
    default:
      return 'bg-gray-100 dark:bg-gray-900/50 text-gray-700 dark:text-gray-400'
  }
}

const getTypeBadgeColor = (type: NotificationType) => {
  switch (type) {
    case 'RESULT':
      return 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
    case 'EVENT':
      return 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
    case 'ALERT':
      return 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
    case 'FEE':
      return 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
    case 'GENERAL':
      return 'bg-gray-100 text-gray-700 dark:bg-gray-900/40 dark:text-gray-300'
    default:
      return 'bg-gray-100 text-gray-700 dark:bg-gray-900/40 dark:text-gray-300'
  }
}

export default function StudentNotificationsPage() {
  const dispatch = useAppDispatch()
  const { user } = useAppSelector((state) => state.auth)
  const { notifications, loading } = useAppSelector((state) => state.notifications)

  const isUserDataReady = !!(user?.studentCode && user?.id)

  useEffect(() => {
    async function fetchNotifications() {
      if (!user?.studentCode) {
        dispatch(setLoading(false))
        return
      }
      
      dispatch(setLoading(true))
      try {
        const response = await apiClient.get<NotificationsResponse>(
          `/api/notifications/student/[studentCode]${encodeURIComponent(user.studentCode)}`
        )
        
        if (response.success && response.data) {
          const notificationsData = Array.isArray(response.data) ? response.data : []
          const mapped: ReduxNotification[] = notificationsData.map((n: ApiNotification) => ({
            id: n.id,
            type: n.type,
            title: n.title,
            message: n.message,
            isRead: n.isRead,
            createdAt: n.createdAt,
            data: n.data,
            createdByName: n.createdBy?.admin?.name ?? n.createdBy?.email ?? undefined,
          }))
          dispatch(setNotifications(mapped))
        } else {
          dispatch(setNotifications([]))
          if (response.error) {
            console.error('Notifications API error:', response.error)
          }
        }
      } catch (error) {
        console.error('Failed to fetch notifications:', error)
        dispatch(setNotifications([]))
        if (error instanceof Error && (error.message.includes('timeout') || error.message.includes('timed out'))) {
          toast.error("Request timed out. Please refresh the page and try again.")
        }
      } finally {
        dispatch(setLoading(false))
      }
    }

    fetchNotifications()
  }, [user?.studentCode, dispatch, isUserDataReady])

  async function handleMarkAsRead(notificationId: string) {
    try {
      const response = await apiClient.post(`/api/notifications/${notificationId}/read`, {})
      if (response.success) {
        dispatch(markAsRead(notificationId))
      }
    } catch {
      dispatch(markAsRead(notificationId))
    }
  }

  const unreadNotifications = notifications.filter(n => !n.isRead)
  const readNotifications = notifications.filter(n => n.isRead)

  if (loading || !isUserDataReady) {
    return (
      <ProtectedRoute allowedRoles={["STUDENT"]}>
        <StudentLayout>
          <div className="min-h-screen bg-background flex items-center justify-center p-4">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 sm:w-14 sm:h-14 bg-gradient-to-br from-primary to-primary/80 rounded-xl shadow-md">
                <Bell className="h-6 w-6 sm:h-7 sm:w-7 text-white" />
              </div>
              <p className="text-muted-foreground">
                {!isUserDataReady ? "Loading user data..." : "Loading your notifications..."}
              </p>
            </div>
          </div>
        </StudentLayout>
      </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute allowedRoles={["STUDENT"]}>
      <StudentLayout>
        <div className="min-h-screen bg-background w-full">
          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
            
            {/* Header Section */}
            <div className="mb-8 sm:mb-10">
              <div className="flex items-center gap-3 sm:gap-4 mb-4">
                <div className="inline-flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 bg-gradient-to-br from-primary to-primary/80 rounded-xl shadow-md">
                  <Bell className="h-6 w-6 sm:h-7 sm:w-7 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground">
                    Notifications
                  </h1>
                  <p className="text-sm sm:text-base text-muted-foreground">
                    {notifications.length} total • {unreadNotifications.length} unread
                  </p>
                </div>
              </div>
            </div>

            {/* Notifications Content */}
            <div className="w-full space-y-6 sm:space-y-8">
              {notifications.length === 0 ? (
                <Card className="border shadow-sm bg-card/50 backdrop-blur-sm w-full">
                  <CardContent className="flex flex-col items-center justify-center py-12 sm:py-16">
                    <Bell className="h-12 w-12 sm:h-16 sm:w-16 text-muted-foreground/30 mb-3" />
                    <p className="text-lg sm:text-xl font-semibold text-foreground mb-2">No notifications yet</p>
                    <p className="text-sm sm:text-base text-muted-foreground text-center">
                      You&apos;re all caught up! Check back later for updates.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <>
                  {/* Unread Notifications Section */}
                  {unreadNotifications.length > 0 && (
                    <div className="space-y-3 sm:space-y-4">
                      <div className="flex items-center gap-2 px-1">
                        <div className="w-1.5 h-5 bg-gradient-to-b from-primary to-primary/60 rounded-full"></div>
                        <h2 className="text-base sm:text-lg font-semibold text-foreground">New</h2>
                        <Badge variant="secondary" className="bg-primary/10 text-primary text-xs sm:text-sm px-2">
                          {unreadNotifications.length}
                        </Badge>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                        {unreadNotifications.map((notification) => (
                          <Card 
                            key={notification.id} 
                            className={`border ${getNotificationBgColor(notification.type)} shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer group overflow-hidden`}
                            onClick={() => handleMarkAsRead(notification.id)}
                          >
                            <CardContent className="p-3 sm:p-4">
                              <div className="flex gap-3 sm:gap-4">
                                <div className={`flex-shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center ${getIconBgColor(notification.type)}`}>
                                  {getNotificationIcon(notification.type)}
                                </div>
                                
                                <div className="flex-1 space-y-2 min-w-0">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex-1 min-w-0">
                                      <p className="font-semibold text-sm sm:text-base text-foreground group-hover:text-primary transition-colors line-clamp-2">
                                        {notification.title}
                                      </p>
                                    </div>
                                    <Button 
                                      variant="ghost" 
                                      size="sm" 
                                      className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0 h-7 w-7 p-0"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        handleMarkAsRead(notification.id)
                                      }}
                                    >
                                      <CheckCircle className="h-4 w-4 text-primary" />
                                    </Button>
                                  </div>
                                  
                                  <p className="text-xs sm:text-sm text-foreground/80 line-clamp-2">
                                    {notification.message}
                                  </p>
                                  
                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    <Badge 
                                      variant="outline" 
                                      className={`${getTypeBadgeColor(notification.type)} text-xs font-medium border-0`}
                                    >
                                      {notification.type}
                                    </Badge>
                                    <span className="text-xs text-muted-foreground">
                                      {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Read Notifications Section */}
                  {readNotifications.length > 0 && (
                    <div className="space-y-3 sm:space-y-4">
                      <div className="flex items-center gap-2 px-1">
                        <div className="w-1.5 h-5 bg-muted-foreground/40 rounded-full"></div>
                        <h2 className="text-base sm:text-lg font-semibold text-foreground/70">Earlier</h2>
                        <Badge variant="secondary" className="bg-muted text-muted-foreground text-xs sm:text-sm px-2">
                          {readNotifications.length}
                        </Badge>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                        {readNotifications.map((notification) => (
                          <Card 
                            key={notification.id} 
                            className={`border ${getNotificationBgColor(notification.type)} shadow-sm hover:shadow-md transition-all duration-300 opacity-75 hover:opacity-100 bg-card/40`}
                          >
                            <CardContent className="p-3 sm:p-4">
                              <div className="flex gap-3 sm:gap-4">
                                <div className={`flex-shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center ${getIconBgColor(notification.type)} opacity-60`}>
                                  {getNotificationIcon(notification.type)}
                                </div>
                                
                                <div className="flex-1 space-y-2 min-w-0">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex-1 min-w-0">
                                      <p className="font-semibold text-sm sm:text-base text-foreground/70 line-clamp-2">
                                        {notification.title}
                                      </p>
                                    </div>
                                    <MessageSquare className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                  </div>
                                  
                                  <p className="text-xs sm:text-sm text-foreground/60 line-clamp-2">
                                    {notification.message}
                                  </p>
                                  
                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    <Badge 
                                      variant="outline" 
                                      className={`${getTypeBadgeColor(notification.type)} text-xs font-medium border-0 opacity-60`}
                                    >
                                      {notification.type}
                                    </Badge>
                                    <span className="text-xs text-muted-foreground">
                                      {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </StudentLayout>
    </ProtectedRoute>
  )
}
