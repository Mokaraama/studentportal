"use client"

import { useRouter } from "next/navigation"
import Link from "next/link"
import React from "react"

export default function NotFound() {
  const router = useRouter()

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
      <div className="max-w-lg w-full bg-white rounded-md shadow-md p-8 text-center">
        <h1 className="text-3xl font-bold mb-2">Page not found</h1>
        <p className="text-sm text-muted-foreground mb-6">
          The page you&apos;re looking for doesn&apos;t exist or has been moved. Use the button below to return to the previous step.
        </p>
        <div className="flex justify-center gap-4">
          <button
            className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300"
            onClick={() => router.back()}
          >
            Go Back
          </button>
          <Link
            href="/"
            className="px-4 py-2 rounded bg-primary text-white hover:opacity-90"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  )
}
