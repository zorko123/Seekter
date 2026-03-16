"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import {
  LayoutDashboard,
  Users,
  Settings,
  Ticket,
  LogOut,
  UserPlus,
  DollarSign,
  Ban,
  FileText,
  ListChecks,
  ClipboardList,
} from "lucide-react"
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
  useSidebar,
} from "@/components/ui/sidebar"
import { useAuth } from "@/contexts/AuthContext"
import { Button } from "@/components/ui/button"
import { showToast } from "@/lib/utils/toast"
import { getUserProfile } from "@/lib/api/user-profile"
import { NotificationDropdown } from "./NotificationDropdown"
import { cn } from "@/lib/utils"

const adminNav = [
  {
    title: "Dashboard",
    url: "/backend",
    icon: LayoutDashboard,
  },
  {
    title: "Users",
    url: "/backend/users",
    icon: Users,
  },
  {
    title: "Rejected Leads",
    url: "/backend/rejected-leads",
    icon: Ban,
  },
  {
    title: "Tickets",
    url: "/backend/tickets",
    icon: Ticket,
  },
  {
    title: "Affiliates",
    url: "/backend/affiliates",
    icon: UserPlus,
  },
  {
    title: "Applications",
    url: "/backend/applications",
    icon: ClipboardList,
  },
  {
    title: "Monetization Hub",
    url: "/backend/monetization-hub",
    icon: DollarSign,
  },
  {
    title: "Blog Posts",
    url: "/backend/blog-posts",
    icon: FileText,
  },
  {
    title: "Lead Pages",
    url: "/backend/lead-pages",
    icon: ListChecks,
  },
  {
    title: "Settings",
    url: "/backend/settings",
    icon: Settings,
  },
]

export function AdminSidebar() {
  const pathname = usePathname()
  const { signOut, user } = useAuth()
  const [mounted, setMounted] = useState(false)
  const [userName, setUserName] = useState<string | null>(null)
  const { state } = useSidebar()
  const isCollapsed = state === "collapsed"

  // Avoid hydration mismatch by only rendering logo after mount
  useEffect(() => {
    setMounted(true)
  }, [])

  // Fetch user name from profile
  useEffect(() => {
    if (user) {
      getUserProfile()
        .then((profile) => {
          setUserName(profile.name || user.email?.split("@")[0] || "User")
        })
        .catch(() => {
          // Fallback to email username if profile fetch fails
          setUserName(user.email?.split("@")[0] || "User")
        })
    }
  }, [user])

  const handleSignOut = async () => {
    try {
      await signOut()
      showToast("Signed out successfully", "success")
    } catch (error: any) {
      showToast(error.message || "Failed to sign out", "error")
    }
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className={cn(
          "flex items-center gap-2 px-2 py-4",
          isCollapsed && "justify-center"
        )}>
          <div className="flex h-[30px] w-[30px] items-center justify-center shrink-0">
            {mounted ? (
              <img
                src="/Seekter-logo.svg"
                alt="Seekter Logo"
                className="object-contain"
                style={{ width: '30px', height: '30px' }}
              />
            ) : (
              <div className="w-[30px] h-[30px] bg-muted animate-pulse rounded" />
            )}
          </div>
          {!isCollapsed && (
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-foreground">Seekter</span>
              <span className="text-xs text-muted-foreground">Admin Panel</span>
            </div>
          )}
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          {!isCollapsed && <SidebarGroupLabel>Navigation</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu>
              {adminNav.map((item) => {
                const Icon = item.icon
                const isActive = pathname === item.url
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.title}
                    >
                      <Link href={item.url}>
                        <Icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-2">
        {user && (
          <>
            {!isCollapsed && (
              <div className="flex items-center justify-between px-2 py-1 mb-2">
                <p className="text-xs font-semibold text-muted-foreground truncate">
                  Welcome, {userName || user.email?.split("@")[0] || "User"}
                </p>
                <NotificationDropdown scope="admin" />
              </div>
            )}
            {isCollapsed && (
              <div className="mb-2">
                <NotificationDropdown scope="admin" />
              </div>
            )}
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={handleSignOut}
                  tooltip="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign out</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            {!isCollapsed && (
              <p className="text-xs text-muted-foreground px-2 pt-2">
                © 2026 Seekter. All rights reserved.
              </p>
            )}
          </>
        )}
      </SidebarFooter>
    </Sidebar>
  )
}
