"use client"

import { usePathname } from "next/navigation"
import { AppShell } from "@/components/app/AppShell"

const pageHeaders: Record<string, { title: string; subtitle?: string }> = {
  "/find-websites": {
    title: "Find Websites",
    subtitle: "Discover businesses with existing websites",
  },
  "/find-clients": {
    title: "Find Clients",
    subtitle: "Find businesses without websites or weak online presence",
  },
  "/ai-insights": {
    title: "AI Insights",
    subtitle: "AI-generated opportunity summaries and talking points",
  },
  "/saved-leads": {
    title: "Saved Leads",
    subtitle: "View and manage your saved leads",
  },
  "/rejected-leads": {
    title: "Rejected Leads",
    subtitle: "Track why leads were filtered out during search",
  },
  "/search-history": {
    title: "Search History",
    subtitle: "View and re-run previous searches",
  },
  "/outreach-tracker": {
    title: "Outreach Tracker",
    subtitle: "Track your outreach efforts and follow-ups",
  },
  "/lead-navigation": {
    title: "Lead Navigation",
    subtitle: "Explore lead examples and best practices",
  },
  "/settings": {
    title: "Settings",
    subtitle: "Manage your account and preferences",
  },
}

export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const header = pageHeaders[pathname]

  return <AppShell header={header}>{children}</AppShell>
}

