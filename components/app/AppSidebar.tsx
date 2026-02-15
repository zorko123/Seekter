"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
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
  Navigation,
  HelpCircle,
  DollarSign,
  Lock,
} from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { Button } from "@/components/ui/button"
import { showToast } from "@/lib/utils/toast"
import { getUserProfile } from "@/lib/api/user-profile"
import { getSubscriptionStatus } from "@/lib/api/subscription"
import { NotificationDropdown } from "./NotificationDropdown"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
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
    trialLocked: true,
  },
  {
    title: "Monetization Hub",
    url: "/monetization-hub",
    icon: DollarSign,
    trialLocked: true,
  },
  {
    title: "Settings",
    url: "/settings",
    icon: Settings,
  },
  {
    title: "Help Center",
    url: "/help-center",
    icon: HelpCircle,
  },
]

export function AppSidebar() {
  const pathname = usePathname()
  const { signOut, user } = useAuth()
  const [mounted, setMounted] = useState(false)
  const [userName, setUserName] = useState<string | null>(null)
  const [isTrialLocked, setIsTrialLocked] = useState<boolean | null>(null)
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

  // Fetch subscription to lock Lead Navigation & Monetization Hub for trial users
  useEffect(() => {
    if (!user) {
      setIsTrialLocked(null)
      return
    }
    getSubscriptionStatus()
      .then((data) => {
        setIsTrialLocked(data.subscription?.isTrialActive === true)
      })
      .catch(() => setIsTrialLocked(false))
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
              <span className="text-xs text-muted-foreground">Lead Discovery</span>
            </div>
          )}
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          {!isCollapsed && <SidebarGroupLabel>Main</SidebarGroupLabel>}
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
          {!isCollapsed && <SidebarGroupLabel>Tools</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu>
              {secondaryNav.map((item) => {
                const locked = "trialLocked" in item && item.trialLocked && isTrialLocked === true
                return (
                  <SidebarMenuItem key={item.title}>
                    {locked ? (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <SidebarMenuButton
                              asChild
                              isActive={false}
                              className={cn(
                                "opacity-70 text-muted-foreground hover:text-muted-foreground"
                              )}
                            >
                              <Link href="/pricing" className="flex items-center gap-2">
                                <Lock className="h-4 w-4 shrink-0" />
                                <span>{item.title}</span>
                              </Link>
                            </SidebarMenuButton>
                          </TooltipTrigger>
                          <TooltipContent side="right">
                            <p>Upgrade to get access</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    ) : (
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
                    )}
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
                <NotificationDropdown />
              </div>
            )}
            {isCollapsed && (
              <div className="mb-2">
                <NotificationDropdown />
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

