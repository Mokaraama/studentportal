"use client";

import type React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAppSelector } from "../redux/hooks";
import { clearAuthData } from "../lib/auth/client";
import { cn } from "@/lib/ultis";
import { Button } from "./ui/button";
import {
  GraduationCap,
  LayoutDashboard,
  Users,
  FileUp,
  Bell,
  LogOut,
  Menu,
  MessageSquare,
  BookOpen,
} from "lucide-react";
import { ThemeToggle } from "./theme-toggle";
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
  { name: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { name: "Students", href: "/admin/students", icon: Users },
  { name: "Courses", href: "/admin/courses", icon: BookOpen },
  { name: "Academic Records", href: "/admin/academic-records", icon: GraduationCap },
  { name: "Upload Results", href: "/admin/results/entry", icon: FileUp },
  { name: "Notifications", href: "/admin/notifications", icon: Bell },
  { name: "Helpdesk", href: "/admin/helpdesk", icon: MessageSquare },
];

export function ManageStudentPasswordsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAppSelector((state) => state.auth);

  function handleLogout() {
    clearAuthData();
    router.push("/login/admin");
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen bg-background">
        <Sidebar className="hidden lg:flex lg:flex-col lg:w-64">
          <SidebarHeader>
            <div className="flex items-center gap-2">
              <GraduationCap className="h-6 w-6 text-primary" />
              <span className="font-semibold text-foreground">
                Unity University
              </span>
            </div>
            <ThemeToggle />
          </SidebarHeader>
          <SidebarContent>
            <div className="border-b border-border p-4">
              <p className="text-sm font-medium text-foreground">{user?.name}</p>
              <p className="text-xs text-muted-foreground">Admin</p>
            </div>
            <SidebarMenu>
              {navigation.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <SidebarMenuItem key={item.name}>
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
                      </SidebarMenuButton>
                    </Link>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter>
            <div className="border-t border-border p-2">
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
          <header className="flex h-16 items-center justify-between border-b border-border bg-card px-4 lg:hidden">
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

          <main className="flex-1 overflow-y-auto p-2 sm:p-3 md:p-4 min-w-0">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}