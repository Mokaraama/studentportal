"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { SearchX } from "lucide-react"

export function NotFoundPage({
  title = "Page not found",
  description = "The page you are looking for doesn’t exist or has been moved.",
  backLabel = "Go back",
  actionHref,
}: {
  title?: string
  description?: string
  backLabel?: string
  actionHref?: string
}) {
  const router = useRouter()

  const onBack = () => {
    if (actionHref) {
      router.push(actionHref)
    } else {
      router.back()
    }
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <SearchX className="h-6 w-6 text-muted-foreground" />
          </div>
          <CardTitle className="text-xl">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button onClick={onBack}>{backLabel}</Button>
          <Link href="/">
            <Button variant="outline">Home</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
