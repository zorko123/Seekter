"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTheme } from "next-themes"
import { useEffect, useState } from "react"
import {
  Globe,
  Users,
  Sparkles,
  Bookmark,
  History,
  MessageSquare,
  Settings,
  LogOut,
  Ban,
  Navigation,
} from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { Button } from "@/components/ui/button"
import { showToast } from "@/lib/utils/toast"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

const primaryNav = [
  {
    title: "Find Websites",
    url: "/find-websites",
    icon: Globe,
  },
  {
    title: "Find Clients",
    url: "/find-clients",
    icon: Users,
  },
  {
    title: "AI Insights",
    url: "/ai-insights",
    icon: Sparkles,
  },
]

const secondaryNav = [
  {
    title: "Saved Leads",
    url: "/saved-leads",
    icon: Bookmark,
  },
  {
    title: "Rejected Leads",
    url: "/rejected-leads",
    icon: Ban,
  },
  {
    title: "Search History",
    url: "/search-history",
    icon: History,
  },
  {
    title: "Outreach Tracker",
    url: "/outreach-tracker",
    icon: MessageSquare,
  },
  {
    title: "Lead Navigation",
    url: "/lead-navigation",
    icon: Navigation,
  },
  {
    title: "Settings",
    url: "/settings",
    icon: Settings,
  },
]

export function AppSidebar() {
  const pathname = usePathname()
  const { signOut, user } = useAuth()
  const { theme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  // Avoid hydration mismatch by only rendering logo after mount
  useEffect(() => {
    setMounted(true)
  }, [])

  const handleSignOut = async () => {
    try {
      await signOut()
      showToast("Signed out successfully", "success")
    } catch (error: any) {
      showToast(error.message || "Failed to sign out", "error")
    }
  }

  // Determine which logo to use based on theme
  // resolvedTheme accounts for system theme preference
  // Light theme (white background) → seekter-white.png
  // Dark theme (dark background) → seekter-black.png
  const isDark = mounted && (resolvedTheme === "dark" || theme === "dark")
  const logoSrc = isDark ? "/seekter-black.png" : "/seekter-white.png"

  return (
    <Sidebar>
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2 px-2 py-4">
          <div className="flex h-10 w-10 items-center justify-center shrink-0">
            {mounted ? (
              <img
                src={logoSrc}
                alt="Seekter Logo"
                className="object-contain"
                style={{ width: '40px', height: '40px' }}
              />
            ) : (
              <div className="w-10 h-10 bg-muted animate-pulse rounded" />
            )}
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold">Seekter</span>
            <span className="text-xs text-muted-foreground">Lead Discovery</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Main</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {primaryNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === item.url}
                    tooltip={item.title}
                  >
                    <Link href={item.url}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Tools</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {secondaryNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === item.url}
                    tooltip={item.title}
                  >
                    <Link href={item.url}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-4 space-y-2">
        {user && (
          <div className="px-2 py-1">
            <p className="text-xs text-muted-foreground truncate">{user.email}</p>
          </div>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start"
          onClick={handleSignOut}
        >
          <LogOut className="mr-2 h-4 w-4" />
          Sign out
        </Button>
        <p className="text-xs text-muted-foreground px-2">
          © 2024 Seekter. All rights reserved.
        </p>
      </SidebarFooter>
    </Sidebar>
  )
}

