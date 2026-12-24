"use client"

import { useEffect } from "react"
import { ErrorPage } from "@/components/error-page"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Optionally report error to monitoring here
    // console.error(error)
  }, [error])

  return (
    <ErrorPage
      title="Something went wrong"
      description={error?.message || "An unexpected error occurred."}
      actionLabel="Go back"
      retry={reset}
    />
  )
}
