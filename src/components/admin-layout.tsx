"use client"

import { Umbrella } from 'lucide-react'
import type React from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from 'next/navigation'
import { clearAuthData } from "../lib/auth/client"
import { cn } from "@/lib/ultis"
import { Button } from "./ui/button"
import { GraduationCap, LayoutDashboard, Users, FileUp, LogOut, Menu, MessageSquare, BookOpen, User, DollarSign, Calendar } from 'lucide-react'
import { Badge } from "./ui/badge"
import { apiClient } from "@/lib/api/client"
import { ThemeToggle } from "./theme-toggle"
import {
  Sidebar,
  SidebarProvider,
  SidebarTrigger,
  SidebarContent,
  SidebarHeader,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/sidebar"

const navigation = [
  { name: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { name: "Students", href: "/admin/students", icon: Users },
  { name: "Finance", href: "/admin/finance", icon: DollarSign },
  // { name: "Payments", href: "/admin/payments", icon: LayoutDashboard },
  // { name: "Fees", href: "/admin/fees", icon: LayoutDashboard },
  { name: "Courses", href: "/admin/courses", icon: BookOpen },
  { name: "Timetable", href: "/admin/timetable", icon: Calendar },
  { name: "Payment Numbers", href: "/admin/payment-numbers", icon: Umbrella },
  { name: "Faculties", href: "/admin/faculties", icon: GraduationCap },
  { name: "Departments", href: "/admin/departments", icon: GraduationCap },
  { name: "Results Dashboard", href: "/admin/results/dashboard", icon: LayoutDashboard },
  { name: "Upload Results", href: "/admin/results/entry", icon: FileUp },
  { name: "Helpdesk", href: "/admin/helpdesk", icon: MessageSquare },
]


interface HelpdeskUnreadCountResponse {
  totalUnread: number
  conversationsWithUnread?: Array<{
    id: string
    unreadCount: number
  }>
}

 



export function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  // const { user } = useAppSelector((state) => state.auth)
  const [unreadHelpdesk, setUnreadHelpdesk] = useState(0)
  
  const [canSeeFinance, setCanSeeFinance] = useState(false)

  // Fetch counts for Helpdesk and Admin Notifications
  useEffect(() => {
    let mounted = true
    let id1: NodeJS.Timeout | null = null
    let id2: NodeJS.Timeout | null = null

    // Check if we're on the helpdesk page
    const isOnHelpdeskPage = pathname === "/admin/helpdesk"

    async function loadHelpdeskCount() {
      if (!mounted || document.hidden || isOnHelpdeskPage) {
        // Don't load count if on helpdesk page
        if (isOnHelpdeskPage && mounted) {
          setUnreadHelpdesk(0)
        }
        return
      }
      try {
        const res = await apiClient.get<HelpdeskUnreadCountResponse>("/api/helpdesk/unread-count")
        if (mounted && res.success && res.data && typeof res.data.totalUnread === "number") {
          setUnreadHelpdesk(res.data.totalUnread)
        }
      } catch {
        // Silently handle errors
      }
    }

    

    // Clear helpdesk count immediately if on helpdesk page
    if (isOnHelpdeskPage) {
      setUnreadHelpdesk(0)
    }

    // Only load and poll when page is visible
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // Stop polling when hidden
        if (id1) {
          clearInterval(id1)
          id1 = null
        }
        if (id2) {
          clearInterval(id2)
          id2 = null
        }
      } else {
        // Resume polling when visible (but not on helpdesk page)
        if (!id1 && mounted && !isOnHelpdeskPage) {
          loadHelpdeskCount()
          id1 = setInterval(loadHelpdeskCount, 60000) // 60 seconds
        }
        
      }
    }

    // Initial load only if page is visible and not on helpdesk page
    if (!document.hidden) {
      if (!isOnHelpdeskPage) {
        loadHelpdeskCount()
        id1 = setInterval(loadHelpdeskCount, 60000) // Increased from 30 to 60 seconds
      }
      
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)

    // Listen for helpdesk unread count clearing/updates from helpdesk interface
    const handleHelpdeskUnreadCleared = (event: Event) => {
      if (!mounted || isOnHelpdeskPage) return
      const detail = (event as CustomEvent<{ count?: number }>).detail
      const next = typeof detail?.count === 'number' ? detail.count : 0
      setUnreadHelpdesk(next)
    }

    window.addEventListener('helpdeskUnreadCleared', handleHelpdeskUnreadCleared as EventListener)

    return () => {
      mounted = false
      if (id1) clearInterval(id1)
      
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      window.removeEventListener('helpdeskUnreadCleared', handleHelpdeskUnreadCleared as EventListener)
    }
  }, [pathname])

  // Determine visibility of Finance menu based on section
  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const res = await apiClient.get('/api/auth/me')
        if (active && res.success && res.data) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const d = res.data as any
          const role = d.role as string
          const section = d.profile?.section as string | null
          setCanSeeFinance(Boolean(role === 'SUPERADMIN' || (section && section.toLowerCase() === 'finance')))
        }
      } catch {
        // ignore
      }
    })()
    return () => { active = false }
  }, [])

  // Session redirect handling with visibility-aware timers
  useEffect(() => {
    const VISIBLE_GRACE_MS = 30 * 60 * 1000
    const AWAY_GRACE_MS = 5 * 60 * 1000
    const activityEvents = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"] as const

    let visibleTimer: number | null = null
    let hiddenAt: number | null = null
    let redirected = false
    let mounted = true

    

    const redirectToLogin = () => {
      if (redirected || !mounted) return
      redirected = true
      clearAuthData()
      router.push("/login/admin")
    }

    const scheduleVisibleTimer = () => {
      // While the page is visible, do not auto-logout based on a timer.
      // We still keep a no-op timer to avoid tight loops, but logout is
      // only evaluated when the tab has been hidden for longer than
      // AWAY_GRACE_MS and the token is actually expired.
      if (visibleTimer) window.clearTimeout(visibleTimer)
      visibleTimer = window.setTimeout(() => {
        // no-op: real expiry handling is done on visibilitychange
      }, VISIBLE_GRACE_MS)
    }

    const handleActivity = () => {
      if (!document.hidden) {
        scheduleVisibleTimer()
      }
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        hiddenAt = Date.now()
        if (visibleTimer) {
          window.clearTimeout(visibleTimer)
          visibleTimer = null
        }
      } else {
        const awayDuration = hiddenAt ? Date.now() - hiddenAt : 0
        hiddenAt = null
        scheduleVisibleTimer()
        if (awayDuration > AWAY_GRACE_MS) {
          redirectToLogin()
        }
      }
    }

    activityEvents.forEach((eventName) => window.addEventListener(eventName, handleActivity))
    document.addEventListener("visibilitychange", handleVisibilityChange)
    scheduleVisibleTimer()

    return () => {
      mounted = false
      if (visibleTimer) window.clearTimeout(visibleTimer)
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, handleActivity))
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [router])

  function handleLogout() {
    clearAuthData()
    router.push("/login/admin")
  }

  // Removed admin notifications UI and polling per requirement

  return (
    <SidebarProvider>
      <div className="flex min-h-screen bg-background">

        {/* Sidebar */}
        <Sidebar className="hidden lg:flex lg:flex-col lg:w-64">
          <SidebarHeader className="animate-slide-in-left">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-6 w-6 text-primary" />
              <span className="font-semibold text-foreground">Unity University</span>
            </div>
            <ThemeToggle />
          </SidebarHeader>
          <SidebarContent>
            <div className="border-b border-border p-4 animate-fade-in">
              <p className="text-sm font-medium text-foreground">{User?.name}</p>
              <p className="text-xs text-muted-foreground">Admin</p>
            </div>
            <SidebarMenu>
              {navigation
                .filter((item) => item.name !== 'Finance' ? true : canSeeFinance)
                .map((item) => {
                const isActive = pathname === item.href
                return (
                  <SidebarMenuItem key={item.name} className="sidebar-menu-item animate-slide-in-left">
                    <Link href={item.href} passHref>
                      <SidebarMenuButton
                        isActive={isActive}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                          isActive
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                        )}
                      >
                        <item.icon className="h-4 w-4" />
                        {item.name}
                        {item.name === "Helpdesk" && unreadHelpdesk > 0 && pathname !== "/admin/helpdesk" && (
                          <Badge
                            variant="destructive"
                            className="ml-auto notification-badge"
                          >
                            {unreadHelpdesk}
                          </Badge>
                        )}
                        
                      </SidebarMenuButton>
                    </Link>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter className="animate-slide-in-left">
            <div className="border-t border-border p-2">
              <Link href="/admin/settings" passHref>
                <Button variant="ghost" className="w-full justify-start">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="mr-3 h-4 w-4"
                  >
                    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0-.73 2.73l-.15.1a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l-.22.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                  </svg>
                  Settings
                </Button>
              </Link>
              <Button variant="ghost" className="w-full justify-start" onClick={handleLogout}>
                <LogOut className="mr-3 h-4 w-4" />
                Logout
              </Button>
            </div>
          </SidebarFooter>
        </Sidebar>

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar - made fixed position with z-index */}
          <div className="fixed top-0 right-0 left-0 lg:left-64 hidden lg:flex w-full lg:w-auto justify-between items-center h-16 px-8 border-b border-border bg-card z-40 shadow-sm animate-slide-in-right">
            <ThemeToggle />
            
          </div>

          {/* Mobile Header - made fixed position with z-index */}
          <header className="fixed top-0 left-0 right-0 flex h-16 items-center justify-between border-b border-border bg-card px-4 lg:hidden z-40 shadow-sm animate-slide-in-right">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-6 w-6 text-primary" />
              <span className="font-semibold text-foreground">Unity University</span>
            </div>
            <div className="flex items-center gap-2">
              
              <ThemeToggle />
              <SidebarTrigger>
                <Menu className="h-5 w-5" />
              </SidebarTrigger>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto overflow-x-hidden pl-2 pt-2 pb-2 sm:pl-3 sm:pt-3 sm:pb-3 md:pl-4 md:pt-4 md:pb-4 mt-20 lg:mt-16 animate-fade-in min-w-0">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  )
}
