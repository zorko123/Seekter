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
  Gift,
  Share2,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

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
    monetizationLocked: true,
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
  const [isMonetizationLocked, setIsMonetizationLocked] = useState<boolean | null>(null)
  const [referDialogOpen, setReferDialogOpen] = useState(false)
  const [shareDialogOpen, setShareDialogOpen] = useState(false)
  const [sharePostUrl, setSharePostUrl] = useState("")
  const [shareEmail, setShareEmail] = useState("")
  const [referSubmitting, setReferSubmitting] = useState(false)
  const [shareSubmitting, setShareSubmitting] = useState(false)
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

  // Fetch subscription: trial locks Lead Nav + Monetization; early_adopter locks only Monetization Hub
  useEffect(() => {
    if (!user) {
      setIsTrialLocked(null)
      setIsMonetizationLocked(null)
      return
    }
    getSubscriptionStatus()
      .then((data) => {
        const isTrial = data.subscription?.isTrialActive === true
        // subscription.type is typed without "early_adopter" but backend can return it; use loose check
        const isEarlyAdopter = (data.subscription as any)?.type === "early_adopter"
        setIsTrialLocked(isTrial)
        setIsMonetizationLocked(isTrial || isEarlyAdopter)
      })
      .catch(() => {
        setIsTrialLocked(false)
        setIsMonetizationLocked(false)
      })
  }, [user])

  const handleSignOut = async () => {
    try {
      await signOut()
      showToast("Signed out successfully", "success")
    } catch (error: any) {
      showToast(error.message || "Failed to sign out", "error")
    }
  }

  const onReferApply = async () => {
    setReferSubmitting(true)
    try {
      const res = await fetch("/api/applications/referral", { method: "POST" })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Failed to apply")
      showToast("Application submitted. We'll get back to you by email.", "success")
      setReferDialogOpen(false)
    } catch (e: unknown) {
      showToast((e as Error)?.message || "Something went wrong", "error")
    } finally {
      setReferSubmitting(false)
    }
  }

  const onShareApply = async () => {
    if (!sharePostUrl.trim()) {
      showToast("Please enter a link to your post", "error")
      return
    }
    if (!user && !shareEmail.trim()) {
      showToast("Please enter your email", "error")
      return
    }
    setShareSubmitting(true)
    try {
      const res = await fetch("/api/applications/social-share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postUrl: sharePostUrl.trim(),
          ...(user ? {} : { email: shareEmail.trim() }),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Failed to submit")
      showToast("Application submitted. We'll get back to you soon.", "success")
      setShareDialogOpen(false)
      setSharePostUrl("")
      setShareEmail("")
    } catch (e: unknown) {
      showToast((e as Error)?.message || "Something went wrong", "error")
    } finally {
      setShareSubmitting(false)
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
      <SidebarContent className="gap-0">
        <SidebarGroup className="py-1 px-2">
          {!isCollapsed && <SidebarGroupLabel className="h-6">Main</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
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
        <SidebarGroup className="py-1 px-2 pt-0">
          {!isCollapsed && <SidebarGroupLabel className="h-6">Tools</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              {secondaryNav.map((item) => {
                const lockedByTrial = "trialLocked" in item && item.trialLocked && isTrialLocked === true
                const lockedByMonetization = "monetizationLocked" in item && (item as { monetizationLocked?: boolean }).monetizationLocked && isMonetizationLocked === true
                const locked = lockedByTrial || lockedByMonetization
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
                            <p>Upgrade to a higher plan to get access</p>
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
        <SidebarGroup className="py-1 px-2 pt-0">
          {!isCollapsed && <SidebarGroupLabel className="h-6">Rewards</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              <SidebarMenuItem>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <SidebarMenuButton
                        onClick={() => setReferDialogOpen(true)}
                        tooltip="Earn commission when you refer new subscribers"
                      >
                        <Gift className="h-4 w-4" />
                        <span>Refer & Earn</span>
                      </SidebarMenuButton>
                    </TooltipTrigger>
                    <TooltipContent side="right" sideOffset={8}>
                      <p>Earn commission when you refer new subscribers.</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <SidebarMenuButton
                        onClick={() => setShareDialogOpen(true)}
                        tooltip="Share us on social and get 50% off"
                      >
                        <Share2 className="h-4 w-4" />
                        <span>Share & Get Rewarded</span>
                      </SidebarMenuButton>
                    </TooltipTrigger>
                    <TooltipContent side="right" sideOffset={8}>
                      <p>Share us on social and get 50% off your next month.</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </SidebarMenuItem>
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

      <Dialog open={referDialogOpen} onOpenChange={setReferDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Refer & Earn</DialogTitle>
            <DialogDescription>
              You're about to apply for our Refer & Earn program. Click Apply and we'll get back to you by email.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-3 sm:gap-4">
            <Button variant="outline" onClick={() => setReferDialogOpen(false)} disabled={referSubmitting}>
              Cancel
            </Button>
            <Button onClick={onReferApply} disabled={referSubmitting}>
              {referSubmitting ? "Applying…" : "Apply"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={shareDialogOpen}
        onOpenChange={(open) => {
          setShareDialogOpen(open)
          if (!open) {
            setSharePostUrl("")
            setShareEmail("")
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Share & Get Rewarded</DialogTitle>
            <DialogDescription>
              Share Seekter on social and get 50% off your next month. Submit the link to your post below.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="sidebar-share-post-url">Link to your post</Label>
              <Input
                id="sidebar-share-post-url"
                type="url"
                placeholder="https://..."
                value={sharePostUrl}
                onChange={(e) => setSharePostUrl(e.target.value)}
                disabled={shareSubmitting}
              />
            </div>
            {!user && (
              <div className="grid gap-2">
                <Label htmlFor="sidebar-share-email">Your email</Label>
                <Input
                  id="sidebar-share-email"
                  type="email"
                  placeholder="you@example.com"
                  value={shareEmail}
                  onChange={(e) => setShareEmail(e.target.value)}
                  disabled={shareSubmitting}
                />
              </div>
            )}
          </div>
          <DialogFooter className="gap-3 sm:gap-4">
            <Button variant="outline" onClick={() => setShareDialogOpen(false)} disabled={shareSubmitting}>
              Cancel
            </Button>
            <Button onClick={onShareApply} disabled={shareSubmitting}>
              {shareSubmitting ? "Submitting…" : "Apply"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sidebar>
  )
}

