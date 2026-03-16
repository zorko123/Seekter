"use client"

import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { AppShell } from "@/components/app/AppShell"

const pageHeaders: Record<string, { title: string; subtitle?: string }> = {
  "/find-websites": {
    title: "Find Websites",
  },
  "/find-clients": {
    title: "Find Clients",
  },
  "/ai-insights": {
    title: "AI Insights",
  },
  "/saved-leads": {
    title: "Saved Leads",
  },
  "/search-history": {
    title: "Search History",
  },
  "/outreach-tracker": {
    title: "Outreach Tracker",
  },
  "/lead-navigation": {
    title: "Lead Navigation",
  },
  "/monetization-hub": {
    title: "Monetization Hub",
  },
  "/settings": {
    title: "Settings",
  },
  "/help-center": {
    title: "Help Center",
  },
  "/notifications": {
    title: "Notifications",
  },
}

export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { user } = useAuth()
  const [isChecking, setIsChecking] = useState(true)
  const header = pageHeaders[pathname]

  // Client-side check for on_hold status as backup to middleware
  useEffect(() => {
    const checkSubscriptionStatus = async () => {
      if (!user) {
        setIsChecking(false)
        return
      }

      // Allow settings and pricing pages
      if (pathname === "/settings" || pathname === "/pricing") {
        setIsChecking(false)
        return
      }

      try {
        const response = await fetch("/api/subscription/status")
        if (response.ok) {
          const data = await response.json()
          const subscriptionStatus = data.subscription?.status
          const isTrialActive = data.subscription?.isTrialActive === true
          const isEarlyAdopter = data.subscription?.type === "early_adopter"

          // Trial users cannot access Lead Navigation or Monetization Hub
          if (isTrialActive && (pathname === "/lead-navigation" || pathname === "/monetization-hub")) {
            router.push("/pricing")
            return
          }
          // Early Adopter users cannot access Monetization Hub (upgrade to Starter+)
          if (isEarlyAdopter && pathname === "/monetization-hub") {
            router.push("/pricing")
            return
          }

          if (subscriptionStatus === "on_hold") {
            router.push("/settings?on_hold=true")
            return
          }
        }
      } catch (error) {
        console.error("Error checking subscription status in layout:", error)
      } finally {
        setIsChecking(false)
      }
    }

    checkSubscriptionStatus()
  }, [user, pathname, router])

  // Show loading state while checking (prevents flash of content)
  if (isChecking && user && pathname !== "/settings" && pathname !== "/pricing") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-sm text-muted-foreground">Checking subscription...</div>
      </div>
    )
  }

  return <AppShell header={header}>{children}</AppShell>
}

