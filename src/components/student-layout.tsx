"use client";

import type React from "react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearAuthData, getAuthData } from "@/lib/auth/client";
import {
  Bell,
  BookOpen,
  FileText,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  TrendingUp,
} from "lucide-react";
import { ThemeToggle } from "./theme-toggle";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { cn } from "@/lib/ultis";
import { apiClient } from "@/lib/api/client";
import {
  setLoading as setNotifLoading,
  setNotifications,
} from "@/redux/slices/notificationsSlice";
import { NotificationType } from "@prisma/client";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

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

// Use this type for UI display purposes only
export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  data?: Record<string, unknown>;
  createdByName?: string;
}

function StudentLayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  
  // Student navigation - show all student features including payments
  const navigation = [
    { name: "Dashboard", href: "/student/dashboard", icon: LayoutDashboard },
    { name: "My Results", href: "/student/results", icon: FileText },
    { name: "Performance", href: "/student/performance", icon: TrendingUp },
    { name: "Academic Records", href: "/student/academic-records", icon: FolderOpen },
    { name: "Payments", href: "/student/payments", icon: FileText },
    { name: "Notifications", href: "/student/notifications", icon: Bell },
    { name: "Courses", href: "/student/courses", icon: BookOpen },
    { name: "Helpdesk", href: "/student/helpdesk", icon: MessageSquare }
  ];

  // const navigation = getNavigation(); // Function removed, using direct array
  const { user } = useAppSelector((state) => state.auth);
  const { unreadCount } = useAppSelector((state) => state.notifications); // This is the correct unreadCount
  const [unreadHelpdesk, setUnreadHelpdesk] = useState<number>(0);

  useEffect(() => {
    let mounted = true;
    let intervalId: NodeJS.Timeout | null = null;

    const checkAuth = async () => {
      try {
        await apiClient.get("/api/auth/verify");
      } catch {
        // Do not redirect immediately on transient errors; ProtectedRoute handles expiration.
      }
    };

    async function fetchHelpdeskCount() {
      if (!mounted || document.hidden) return;
      try {
        const res = await apiClient.get<{ totalUnread: number }>("/api/helpdesk/unread-count");
        if (mounted && res.success && res.data && typeof res.data.totalUnread === "number") {
          setUnreadHelpdesk(res.data.totalUnread);
        }
      } catch {
        // Silently handle errors
      }
    }

    async function fetchNotifications() {
      const studentCodeSafe = user?.studentCode;
      if (!studentCodeSafe || !mounted || document.hidden) return;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      try {
        const res = await apiClient.get<{
          success: boolean;
          data?: Notification[];
        }>(`/api/notifications/student/${encodeURIComponent(studentCodeSafe)}`, {
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!mounted) return;

        if (res.success && Array.isArray(res.data)) {
          const mapped: Notification[] = res.data.map((n) => ({
            ...n,
            type: ["info", "success", "warning", "error"].includes(n.type)
              ? (n.type as NotificationType)
              : "info",
          }));
          dispatch(setNotifications(mapped));
        }
      } catch {
        clearTimeout(timeoutId);
      }
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (intervalId) {
          clearInterval(intervalId);
          intervalId = null;
        }
      } else {
        if (!intervalId && mounted && user?.studentCode) {
          fetchNotifications();
          fetchHelpdeskCount();
          intervalId = setInterval(() => {
            if (mounted && !document.hidden && user?.studentCode) {
              fetchNotifications();
              fetchHelpdeskCount();
            }
          }, 60000);
        }
      }
    };

    // Listen for helpdesk unread count clearing/updates from chat interface
    const handleHelpdeskUnreadCleared = (event: Event) => {
      if (!mounted) return;
      const detail = (event as CustomEvent<{ count?: number }>).detail;
      const next = typeof detail?.count === "number" ? detail.count : 0;
      setUnreadHelpdesk(next);
    };

    window.addEventListener('helpdeskUnreadCleared', handleHelpdeskUnreadCleared as EventListener);

    checkAuth();

    if (user?.studentCode && !document.hidden) {
      dispatch(setNotifLoading(true));
      fetchNotifications().finally(() => {
        if (mounted) dispatch(setNotifLoading(false));
      });
      fetchHelpdeskCount();

      intervalId = setInterval(() => {
        if (mounted && !document.hidden && user?.studentCode) {
          fetchNotifications();
          fetchHelpdeskCount();
        }
      }, 60000);
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      mounted = false;
      if (intervalId) clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener('helpdeskUnreadCleared', handleHelpdeskUnreadCleared as EventListener);
    };
  }, [dispatch, router, user?.studentCode]);

  const handleLogout = () => {
    clearAuthData();
    router.push("/login/student");
  };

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
              <p className="text-xs text-muted-foreground">
                {user?.studentCode ?? ""}
              </p>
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
                        {item.name === "Notifications" && unreadCount > 0 && (
                          <Badge variant="destructive" className="ml-auto notification-badge">
                            {unreadCount}
                          </Badge>
                        )}
                        {item.name === "Helpdesk" && unreadHelpdesk > 0 && (
                          <Badge variant="destructive" className="ml-auto notification-badge">
                            {unreadHelpdesk}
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
              <Link href="/student/settings" passHref>
                <Button
                  variant="ghost"
                  className="w-full justify-start"
                >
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

          <main className="flex-1 overflow-y-auto p-2 sm:p-3 md:p-4 animate-fade-in min-w-0">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

export function StudentLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAppSelector((state) => state.auth);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (user?.mustChangePassword && pathname !== "/student/change-password") {
      router.push("/student/change-password");
    }
  }, [user, pathname, router]); // Fixed: removed 'User' from dependencies

  // Redirect timing controls (disabled on payments page)
  useEffect(() => {
    if (pathname.startsWith("/student/payments")) {
      return
    }

    const VISIBLE_GRACE_MS = 30 * 60 * 1000
    const AWAY_GRACE_MS = 6 * 60 * 1000
    const activityEvents = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"] as const

    let visibleTimer: number | null = null
    let hiddenAt: number | null = null
    let redirected = false
    let mounted = true

    const decodeTokenExpiry = () => {
      const { token } = getAuthData()
      if (!token) return null
      const segments = token.split(".")
      if (segments.length < 2) return null
      try {
        let payload = segments[1].replace(/-/g, "+").replace(/_/g, "/")
        const pad = payload.length % 4
        if (pad) payload += "=".repeat(4 - pad)
        const decoded = atob(payload)
        const parsed = JSON.parse(decoded) as { exp?: number }
        return typeof parsed.exp === "number" ? parsed.exp * 1000 : null
      } catch {
        return null
      }
    }

    const isTokenExpired = () => {
      const exp = decodeTokenExpiry()
      if (exp === null) return false
      return Date.now() >= exp
    }

    const redirectToLogin = () => {
      if (redirected || !mounted) return
      redirected = true
      clearAuthData()
      router.push("/login/student")
    }

    const scheduleVisibleTimer = () => {
      // While the page is visible, do not auto-logout based on a timer.
      // A no-op timer is kept; logout is evaluated when the tab has been
      // hidden longer than AWAY_GRACE_MS and the token is expired.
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
        if (awayDuration > AWAY_GRACE_MS && isTokenExpired()) {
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
  }, [router, pathname]);

  if (user?.mustChangePassword) {
    if (pathname === "/student/change-password") {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4">
          <main>{children}</main>
        </div>
      );
    }
    return null;
  }


  return <StudentLayoutContent>{children}</StudentLayoutContent>;
}
