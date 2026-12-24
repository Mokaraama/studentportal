"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertTriangle } from "lucide-react"

export function ErrorPage({
  title = "Something went wrong",
  description = "An unexpected error occurred.",
  actionLabel = "Go back",
  actionHref,
  retry,
}: {
  title?: string
  description?: string
  actionLabel?: string
  actionHref?: string
  retry?: () => void
}) {
  const router = useRouter()

  const onBack = () => {
    if (actionHref) {
      // Prefer explicit link when provided
      router.push(actionHref)
    } else {
      router.back()
    }
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
            <AlertTriangle className="h-6 w-6 text-destructive" />
          </div>
          <CardTitle className="text-xl">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button variant="default" onClick={onBack}>{actionLabel}</Button>
          {retry && (
            <Button variant="outline" onClick={retry}>Try again</Button>
          )}
          <Link href="/">
            <Button variant="ghost">Home</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
