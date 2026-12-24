"use client"

import { ErrorPage } from "@/components/error-page";

export default function HelpdeskError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ErrorPage
      title="Helpdesk dashboard encountered an issue"
      description={
        error?.message ||
        "We couldn’t load the admin helpdesk. Please check your network or permissions and try again."
      }
      actionLabel="Back to Admin"
      actionHref="/admin"
      retry={reset}
    />
  );
}