"use client"

import { useEffect, useRef } from "react"
import { useRouter, usePathname } from "next/navigation"
import { clearAuthData, getAuthData } from "@/lib/auth/client"
import { toast } from "sonner"

export function SessionTimeout() {
  const router = useRouter()
  const pathname = usePathname()
  const warningShownRef = useRef(false)

  useEffect(() => {
    // Only track if authenticated
    const { token } = getAuthData()
    if (!token) return

    // Don't track on public pages (login, etc.)
    if (pathname.startsWith('/login') || pathname.startsWith('/public') || pathname === '/') {
      return
    }

    const TIMEOUT_MS = 10 * 60 * 1000 // 10 minutes

    const handleTimeout = () => {
      if (warningShownRef.current) return
      warningShownRef.current = true
      
      const { role } = getAuthData()
      clearAuthData()
      
      let loginPath = '/login/student'
      if (role === 'ADMIN') loginPath = '/login/admin'
      else if (role === 'SUPERADMIN') loginPath = '/login/superadmin'
      
      toast.error("Session timed out due to inactivity", {
        description: "You have been logged out for security reasons.",
        duration: 5000,
      })
      
      router.push(loginPath)
    }

    // Function to update last active time
    const updateLastActive = () => {
      localStorage.setItem('lastActive', String(Date.now()))
    }

    // Initialize if not set
    if (!localStorage.getItem('lastActive')) {
      updateLastActive()
    }

    // Check interval
    const interval = setInterval(() => {
      const lastActive = localStorage.getItem('lastActive')
      if (lastActive) {
        const now = Date.now()
        const inactiveTime = now - Number(lastActive)
        
        if (inactiveTime > TIMEOUT_MS) {
          // Session timed out
          handleTimeout()
        }
      }
    }, 60 * 1000) // Check every minute

    // Event listeners for activity
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'mousemove', 'click']
    const handleActivity = () => {
      // Throttle updates slightly to avoid excessive storage writes
      const lastActive = localStorage.getItem('lastActive')
      if (!lastActive || Date.now() - Number(lastActive) > 5000) {
        updateLastActive()
      }
    }

    events.forEach(event => document.addEventListener(event, handleActivity))

    // Handle visibility change (tab switch)
    const handleVisibilityChange = () => {
       if (document.visibilityState === 'visible') {
         // When coming back, check immediately
         const lastActive = localStorage.getItem('lastActive')
         if (lastActive) {
            const now = Date.now()
            if (now - Number(lastActive) > TIMEOUT_MS) {
               handleTimeout()
            } else {
                // Still within grace period, update timestamp to reflect "return"
                updateLastActive()
            }
         }
       }
    }
    
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      clearInterval(interval)
      events.forEach(event => document.removeEventListener(event, handleActivity))
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [router, pathname])

  return null
}
