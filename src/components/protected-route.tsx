"use client"

import { useEffect, useState, useRef } from "react"
import { useRouter, usePathname } from "next/navigation"
import { clearAuthData, getAuthData, storeAuthData } from "@/lib/auth/client"
import { toast } from "sonner"
import { apiClient } from "@/lib/api/client"
import { Role } from "@prisma/client"

interface ProtectedRouteProps {
  children: React.ReactNode
  allowedRoles?: Role[] 
}

export function ProtectedRoute({ children, allowedRoles = [] }: ProtectedRouteProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [isLoading, setIsLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authCheckCompleted, setAuthCheckCompleted] = useState(false)
  const redirectTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const REDIRECT_DELAY_MS = 300000

  useEffect(() => {
    // Only run the auth check once
    if (authCheckCompleted) return
    
    const checkAuth = async () => {
      try {
        const isStudentRoute = pathname.startsWith('/student') || (allowedRoles && allowedRoles.includes('STUDENT'))
        if (typeof window !== 'undefined' && isStudentRoute) {
          const last = localStorage.getItem('lastActive')
          const now = Date.now()
          const limit = 10 * 60 * 1000
          if (last && now - Number(last) > limit) {
            clearAuthData()
            router.push('/login/student')
            return
          }
        }
        // Helper to attempt token refresh using stored refresh token
        const tryRefresh = async (): Promise<boolean> => {
          const { refreshToken } = getAuthData()
          if (!refreshToken) return false

          const refreshRes = await apiClient.post('/api/auth/refresh', { refreshToken })
          if (refreshRes.success && refreshRes.data) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const d = refreshRes.data as any
            storeAuthData(d.token, d.refreshToken, d.role, d.user)
            return true
          }
          return false
        }

        // Check if token exists; if not, try refresh first
        const { token } = getAuthData()
        if (!token) {
          const refreshed = await tryRefresh()
          if (!refreshed) {
            if (pathname.startsWith('/student/payments')) {
              setIsAuthenticated(true)
              return
            } else {
              clearAuthData()
              const loginPath = getLoginPath(allowedRoles)
              toast.error("Session expired. Please log in again.", {
                description: "Redirecting to login page...",
                duration: 3000,
              })
              if (redirectTimeoutRef.current) {
                clearTimeout(redirectTimeoutRef.current)
              }
              redirectTimeoutRef.current = setTimeout(() => {
                router.push(loginPath)
              }, REDIRECT_DELAY_MS)
              return
            }
          }
        }

        // Use the API client with auto-redirect disabled to avoid conflicts
        const response = await apiClient.get('/api/auth/me')
        
        if (response.success && response.data) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const userRole = (response.data as any).role as Role
          
          console.log("Auth check - User role:", userRole, "Allowed roles:", allowedRoles)
          
          if (typeof window !== 'undefined' && (pathname.startsWith('/student') || userRole === 'STUDENT')) {
            localStorage.setItem('lastActive', String(Date.now()))
          }
          
          // Check role if specified
          if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(userRole)) {
            console.log(`Role mismatch - User role: ${userRole}, Required roles: ${allowedRoles}, redirecting to appropriate login`)
            
            // Clear auth data for role mismatches to prevent confusion
            clearAuthData()
            
            // Determine appropriate login path based on user's role
            const redirectPath = getLoginPath([userRole])
            
            // Show user-friendly message
            toast.error("Access denied. You don't have permission to access this page.", {
              description: "Redirecting to appropriate login page...",
              duration: 3000,
            })
            
            // Clear any existing redirect timeout
            if (redirectTimeoutRef.current) {
              clearTimeout(redirectTimeoutRef.current)
            }
            
            if (pathname.startsWith('/student/payments')) {
              setIsAuthenticated(true)
              return
            } else {
              redirectTimeoutRef.current = setTimeout(() => {
                router.push(redirectPath)
              }, REDIRECT_DELAY_MS)
              return
            }
          }
          
          setIsAuthenticated(true)
        } else {
          // Authentication failed - try to refresh once, then retry auth check
          console.warn('❌ Authentication check failed:', response.error)

          const refreshed = await tryRefresh()
          if (refreshed) {
            const retry = await apiClient.get('/api/auth/me')
            if (retry.success && retry.data) {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const userRole = (retry.data as any).role as Role
              if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(userRole)) {
                clearAuthData()
                const redirectPath = getLoginPath([userRole])
                toast.error("Access denied. You don't have permission to access this page.", {
                  description: "Redirecting to appropriate login page...",
                  duration: 3000,
                })
                if (redirectTimeoutRef.current) {
                  clearTimeout(redirectTimeoutRef.current)
                }
                if (pathname.startsWith('/student/payments')) {
                  setIsAuthenticated(true)
                  return
                } else {
                  redirectTimeoutRef.current = setTimeout(() => {
                    router.push(redirectPath)
                  }, REDIRECT_DELAY_MS)
                  return
                }
              }
              setIsAuthenticated(true)
            } else {
              clearAuthData()
              const loginPath = getLoginPath(allowedRoles)
              toast.error("Session expired. Please log in again.", {
                description: "Redirecting to login page...",
                duration: 3000,
              })
              if (redirectTimeoutRef.current) {
                clearTimeout(redirectTimeoutRef.current)
              }
              if (pathname.startsWith('/student/payments')) {
                setIsAuthenticated(true)
              } else {
                redirectTimeoutRef.current = setTimeout(() => {
                  router.push(loginPath)
                }, REDIRECT_DELAY_MS)
              }
            }
          } else {
            // Refresh failed; redirect
            clearAuthData()
            const loginPath = getLoginPath(allowedRoles)
            toast.error("Session expired. Please log in again.", {
              description: "Redirecting to login page...",
              duration: 3000,
            })
            if (redirectTimeoutRef.current) {
              clearTimeout(redirectTimeoutRef.current)
            }
            if (pathname.startsWith('/student/payments')) {
              setIsAuthenticated(true)
            } else {
              redirectTimeoutRef.current = setTimeout(() => {
                router.push(loginPath)
              }, REDIRECT_DELAY_MS)
            }
          }
        }
      } catch (error) {
        console.error("Auth check failed:", error)
        clearAuthData()
        const loginPath = getLoginPath(allowedRoles)
        
        toast.error("Authentication error. Please log in again.", {
          description: "Redirecting to login page...",
          duration: 3000,
        })
        
        // Clear any existing redirect timeout
        if (redirectTimeoutRef.current) {
          clearTimeout(redirectTimeoutRef.current)
        }
        
        redirectTimeoutRef.current = setTimeout(() => {
          router.push(loginPath)
        }, REDIRECT_DELAY_MS)
      } finally {
        setIsLoading(false)
        setAuthCheckCompleted(true)
      }
    }

    checkAuth()
    
    // Cleanup function to clear timeout on unmount
    return () => {
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current)
      }
    }
  }, [router, allowedRoles, authCheckCompleted, pathname])

  // Helper function to determine login path based on allowed roles
  const getLoginPath = (roles?: Role[]): string => {
    if (!roles || roles.length === 0) {
      return "/login/student" // Default fallback
    }
    
    if (roles.includes("ADMIN")) {
      return "/login/admin"
    } else if (roles.includes("SUPERADMIN")) {
      return "/login/superadmin"
    } else if (roles.includes("STUDENT")) {
      return "/login/student"
    }
    
    return "/login/student" // Default fallback
  }

  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground">Verifying your access...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return null
  }

  return <>{children}</>
}
