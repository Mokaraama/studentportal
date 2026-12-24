"use client"

import type React from "react"
import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
// import { useAppSelector } from "@/redux/hooks"
// import { clearAuthData } from "@/lib/auth/client"

import { GraduationCap, LayoutDashboard, Users, Shield, Building2,  LogOut, Menu, BookOpen, FileUp, Bell, MessageSquare, Calendar } from "lucide-react"
import { useAppSelector } from "../redux/hooks"
import { clearAuthData } from "../lib/auth/client"
import { Button } from "./ui/button"
import { Badge } from "./ui/badge"
import { cn } from "@/lib/ultis"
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
} from "@/components/ui/sidebar";

const navigation = [
  { name: "Dashboard", href: "/superadmin/dashboard", icon: LayoutDashboard },
  { name: "Admins", href: "/superadmin/admins", icon: Shield },
  { name: "Students", href: "/superadmin/students", icon: Users },
  { name: "Payments", href: "/superadmin/payments", icon: LayoutDashboard },
  { name: "Courses", href: "/superadmin/courses", icon: BookOpen },
  { name: "Timetable", href: "/superadmin/timetable", icon: Calendar },
  { name: "Results Dashboard", href: "/superadmin/results/dashboard", icon: LayoutDashboard },
  { name: "Upload Results", href: "/superadmin/upload-results", icon: FileUp },
  { name: "Notifications", href: "/superadmin/notifications", icon: Bell },
  { name: "Helpdesk", href: "/superadmin/helpdesk", icon: MessageSquare },
  { name: "Faculties", href: "/superadmin/faculties", icon: Building2 },
  { name: "Departments", href: "/superadmin/departments", icon: Building2 },
];

export function SuperadminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAppSelector((state) => state.auth);
  const [unreadHelpdesk, setUnreadHelpdesk] = useState(0);
  const [unreadAdminMessages, setUnreadAdminMessages] = useState(0);

  useEffect(() => {
    let mounted = true;
    let id: NodeJS.Timeout | null = null;

    async function loadCount() {
      if (!mounted || document.hidden) return;
      const isOnHelpdeskPage = pathname === "/superadmin/helpdesk";
      if (isOnHelpdeskPage) {
        // While on the helpdesk page, keep sidebar badge cleared and skip polling to avoid shaking
        setUnreadHelpdesk(0);
        setUnreadAdminMessages(0);
        return;
      }
      try {
        // Fetch helpdesk unread count
        const helpdeskRes = await apiClient.get<{ data: { totalUnread: number } }>(
          "/api/helpdesk/unread-count"
        );
        if (mounted && helpdeskRes.success && helpdeskRes.data)
          setUnreadHelpdesk(helpdeskRes.data.data.totalUnread);

        // Fetch admin-superadmin unread count
        const adminRes = await apiClient.get<{ data: { totalUnread: number } }>(
          "/api/admin-superadmin/unread-count"
        );
        if (mounted && adminRes.success && adminRes.data)
          setUnreadAdminMessages(adminRes.data.data.totalUnread);
      } catch {
        // Silently handle errors
      }
    }

    // Only poll when page is visible and not on helpdesk page
    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (id) {
          clearInterval(id);
          id = null;
        }
      } else {
        if (!id && mounted && pathname !== "/superadmin/helpdesk") {
          loadCount();
          id = setInterval(loadCount, 60000); // 60 seconds
        }
      }
    };

    // Initial load only if page is visible and not on helpdesk page
    if (!document.hidden && pathname !== "/superadmin/helpdesk") {
      loadCount();
      id = setInterval(loadCount, 60000); // Increased from 30 to 60 seconds
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      mounted = false;
      if (id) clearInterval(id);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [pathname]);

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
      router.push("/login/superadmin")
    }

    const scheduleVisibleTimer = () => {
      // While the page is visible, do not auto-logout based on a timer.
      // We keep a no-op timer to avoid tight loops; actual logout only
      // happens when the tab has been hidden longer than AWAY_GRACE_MS
      // and the token is expired.
      if (visibleTimer) window.clearTimeout(visibleTimer)
      visibleTimer = window.setTimeout(() => {
        // no-op: expiry handling occurs on visibilitychange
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
    clearAuthData();
    router.push("/login/superadmin");
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen bg-background">
        <Sidebar className="hidden lg:flex lg:flex-col lg:w-64">
          <SidebarHeader className="animate-slide-in-left">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-6 w-6 text-primary" />
              <span className="font-semibold text-foreground">
                Unity University
              </span>
            </div>
            <ThemeToggle />
          </SidebarHeader>
          <SidebarContent>
            <div className="border-b border-border p-4 animate-fade-in">
              <p className="text-sm font-medium text-foreground">{user?.name}</p>
              <p className="text-xs text-muted-foreground">Superadmin</p>
            </div>
            <SidebarMenu>
              {navigation.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <SidebarMenuItem key={item.name} className="sidebar-menu-item animate-slide-in-left">
                    <Link href={item.href} passHref>
                      <SidebarMenuButton
                        isActive={isActive}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                          isActive
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                        )}
                      >
                        <item.icon className="h-4 w-4" />
                        {item.name}
                        {item.name === "Helpdesk" && pathname !== "/superadmin/helpdesk" && (unreadHelpdesk + unreadAdminMessages) > 0 && (
                          <Badge variant="destructive" className="ml-auto notification-badge">
                            {unreadHelpdesk + unreadAdminMessages}
                          </Badge>
                        )}
                      </SidebarMenuButton>
                    </Link>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter className="animate-slide-in-left">
            <div className="border-t border-border p-2">
              <Link href="/superadmin/settings" passHref>
                <Button
                  variant="ghost"
                  className="w-full justify-start"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-3 h-4 w-4">
                    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l-.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                  </svg>
                  Settings
                </Button>
              </Link>
              <Button
                variant="ghost"
                className="w-full justify-start"
                onClick={handleLogout}
              >
                <LogOut className="mr-3 h-4 w-4" />
                Logout
              </Button>
            </div>
          </SidebarFooter>
        </Sidebar>

        {/* Mobile Header + Main container */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 items-center justify-between border-b border-border bg-card px-4 lg:hidden animate-slide-in-right">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-6 w-6 text-primary" />
              <span className="font-semibold text-foreground">
                Unity University
              </span>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <SidebarTrigger>
                <Menu className="h-5 w-5" />
              </SidebarTrigger>
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 overflow-y-auto p-2 sm:p-3 md:p-4 animate-fade-in min-w-0">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
