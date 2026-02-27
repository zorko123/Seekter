"use client"

import posthog from "posthog-js"
import { useEffect } from "react"
import { Button } from "@/components/ui/button"

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_POSTHOG_KEY) {
      try {
        posthog.captureException(error, {
          $page: typeof window !== "undefined" ? window.location?.pathname : undefined,
        })
      } catch {
        // ignore PostHog failures
      }
    }
  }, [error])

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-6 py-12">
      <h2 className="text-lg font-semibold text-foreground">Something went wrong</h2>
      <p className="max-w-md text-center text-sm text-muted-foreground">
        We&apos;ve been notified and are looking into it. You can try again or go back.
      </p>
      <Button onClick={reset} variant="default">
        Try again
      </Button>
    </div>
  )
}
