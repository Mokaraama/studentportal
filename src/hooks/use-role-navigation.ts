import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAppSelector } from "@/redux/hooks"
import { clearAuthData } from "@/lib/auth/client"
import { toast } from "sonner"

/**
 * Custom hook to handle role-based navigation and authentication state
 * Prevents users from accessing pages they don't have permission for
 */
export function useRoleNavigation(expectedRoles?: string[]) {
  const router = useRouter()
  const { isAuthenticated, user, role } = useAppSelector((state) => state.auth)

  useEffect(() => {
    // If not authenticated, redirect to appropriate login
    if (!isAuthenticated) {
      const loginPath = getLoginPath(expectedRoles)
      router.push(loginPath)
      return
    }

    // If authenticated but role doesn't match expected roles
    if (expectedRoles && expectedRoles.length > 0 && role && !expectedRoles.includes(role)) {
      console.warn(`Role mismatch: User has role ${role}, but expected one of: ${expectedRoles.join(', ')}`)
      
      // Clear auth data to prevent confusion
      clearAuthData()
      
      // Show user-friendly message
      toast.error("Access denied. You don't have permission to access this page.", {
        description: "Redirecting to appropriate login page...",
        duration: 3000,
      })
      
      // Redirect to appropriate login
      const loginPath = getLoginPath([role]) // Use user's actual role for redirect
      setTimeout(() => {
        router.push(loginPath)
      }, 1000)
      
      return
    }

    // Log successful navigation for debugging
    if (role && expectedRoles) {
      console.log(`Navigation authorized: User role ${role} matches expected roles: ${expectedRoles.join(', ')}`)
    }
  }, [isAuthenticated, role, expectedRoles, router])

  return {
    isAuthenticated,
    user,
    role,
    hasAccess: isAuthenticated && (!expectedRoles || expectedRoles.length === 0 || (role && expectedRoles.includes(role))),
  }
}

/**
 * Helper function to determine login path based on roles
 */
function getLoginPath(roles?: string[]): string {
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