'use client'

import { ReactNode, useEffect } from 'react'
import posthog from 'posthog-js'
import { PostHogProvider as PHProvider } from 'posthog-js/react'
import { usePathname, useSearchParams } from 'next/navigation'

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://eu.posthog.com'

function PostHogPageViewTracker() {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  useEffect(() => {
    if (!POSTHOG_KEY) return
    if (typeof window === 'undefined') return
    // Avoid tracking until PostHog is initialized
    if (!(posthog as any).__loaded && !(posthog as any).__initialized) return

    const url = window.location.href
    posthog.capture('$pageview', {
      $current_url: url,
      $pathname: pathname,
      $search: searchParams.toString() || undefined,
    })
  }, [pathname, searchParams])

  return null
}

export function PostHogProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (!POSTHOG_KEY) return
    if (typeof window === 'undefined') return

    // Prevent double init in Fast Refresh
    if ((posthog as any).__initialized) return

    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      capture_pageview: false, // we handle pageviews manually for App Router
      loaded: (ph) => {
        ;(posthog as any).__initialized = true
        if (process.env.NODE_ENV === 'development') {
          // Don't spam your dev project
          ph.opt_out_capturing()
        }
      },
    })
  }, [])

  if (!POSTHOG_KEY) {
    return <>{children}</>
  }

  return (
    <PHProvider client={posthog}>
      <PostHogPageViewTracker />
      {children}
    </PHProvider>
  )
}

