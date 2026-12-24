import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import type { NotificationType } from "@prisma/client"

interface NotificationData {
  courseCode?: string
  semester?: number
  academicYear?: number
  grade?: string
  examScore?: number
  courseworkScore?: number
  [key: string]: unknown
}

interface Notification {
  id: string
  type: NotificationType
  title: string
  message: string
  isRead: boolean
  createdAt: string
  data?: NotificationData
  createdByName?: string
}

interface NotificationsState {
  notifications: Notification[]
  unreadCount: number
  loading: boolean
}

const initialState: NotificationsState = {
  notifications: [],
  unreadCount: 0,
  loading: false,
}

const notificationsSlice = createSlice({
  name: "notifications",
  initialState,
  reducers: {
    setNotifications: (state, action: PayloadAction<Notification[]>) => {
      const sorted = [...action.payload].sort((a, b) => {
        if (a.isRead !== b.isRead) return a.isRead ? 1 : -1 // unread first
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() // newest first
      })
      state.notifications = sorted
      state.unreadCount = sorted.filter((n) => !n.isRead).length
    },
    addNotification: (state, action: PayloadAction<Notification>) => {
      state.notifications.unshift(action.payload)
      if (!action.payload.isRead) {
        state.unreadCount += 1
      }
    },
    markAsRead: (state, action: PayloadAction<string>) => {
      const idx = state.notifications.findIndex((n) => n.id === action.payload)
      if (idx !== -1) {
        const n = state.notifications[idx]
        if (!n.isRead) {
          n.isRead = true
          state.unreadCount = Math.max(0, state.unreadCount - 1)
          // Re-sort so read item moves below unread, preserving date order
          state.notifications = [...state.notifications].sort((a, b) => {
            if (a.isRead !== b.isRead) return a.isRead ? 1 : -1
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          })
        }
      }
    },
    markAllAsRead: (state) => {
      state.notifications = state.notifications.map((n) => ({ ...n, isRead: true }))
      state.unreadCount = 0
      // Keep sorted by date desc after all read
      state.notifications.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload
    },
  },
})

export const { setNotifications, addNotification, markAsRead, markAllAsRead, setLoading } = notificationsSlice.actions

export default notificationsSlice.reducer