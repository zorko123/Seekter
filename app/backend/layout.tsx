"use client"

import { usePathname } from "next/navigation"
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"
import { AdminSidebar } from "@/components/app/AdminSidebar"

const pageHeaders: Record<string, { title: string; subtitle?: string }> = {
  "/backend": {
    title: "Dashboard",
    subtitle: "Overview of your application",
  },
  "/backend/users": {
    title: "Users",
    subtitle: "Manage users and their roles",
  },
  "/backend/rejected-leads": {
    title: "Rejected Leads",
    subtitle: "Analyze rejected leads from all users",
  },
  "/backend/settings": {
    title: "Settings",
    subtitle: "System configuration and settings",
  },
  "/backend/tickets": {
    title: "Tickets",
    subtitle: "Manage user support tickets",
  },
  "/backend/affiliates": {
    title: "Affiliates",
    subtitle: "Manage affiliate program and referrals",
  },
  "/backend/applications": {
    title: "Applications",
    subtitle: "Refer & Earn and Share & Get Rewarded submissions",
  },
  "/backend/monetization-hub": {
    title: "Monetization Hub",
    subtitle: "Manage monetization articles for users",
  },
  "/backend/blog-posts": {
    title: "Blog Posts",
    subtitle: "Create and manage blog posts",
  },
  "/backend/lead-pages": {
    title: "Lead Pages",
    subtitle: "Create public opportunity run pages",
  },
}

export default function BackendLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const header = pageHeaders[pathname] || pageHeaders["/backend"]

  return (
    <SidebarProvider defaultOpen={true}>
      <AdminSidebar />
      <SidebarInset className="flex h-screen flex-col overflow-hidden">
        {header && (
          <header className="flex h-16 shrink-0 items-center gap-4 border-b border-border bg-background px-4 md:px-6">
            <SidebarTrigger />
            <div className="flex flex-1 items-center justify-between">
              <div className="flex flex-col">
                <h1 className="text-lg font-semibold">{header.title}</h1>
                {header.subtitle && (
                  <p className="text-sm text-muted-foreground">{header.subtitle}</p>
                )}
              </div>
            </div>
          </header>
        )}
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto overflow-x-hidden">
            {children}
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
