import type React from "react"
import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import "./globals.css"
import { ReduxProvider } from "../redux/provider"
import { Toaster } from "@/components/ui/sonner"
import { SessionProvider } from "./SessionProvider"

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],  
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: "Unity University - Student Portal",
  description: "Student management system for Unity University",
}

import { ThemeProvider } from "@/components/theme-provider"
import { SessionTimeout } from "@/components/session-timeout"

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <ThemeProvider>
          <ReduxProvider>
            <SessionProvider>
              <SessionTimeout />
              {children}
              <Toaster richColors position="top-right" />
            </SessionProvider>
          </ReduxProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
