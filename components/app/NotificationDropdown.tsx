"use client"

import { useState, useEffect } from "react"
import { Bell, UserSearch, Brain, Ticket, Settings, User, DollarSign, CalendarClock } from "lucide-react"
import Link from "next/link"
import { getNotifications, getAdminNotifications, markAllNotificationsAsRead, markAllAdminNotificationsAsRead, type Notification } from "@/lib/api/notifications"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { SidebarMenuButton, useSidebar } from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface NotificationDropdownProps {
  /** When "admin", only system/ticket/user notifications (no private lead/ai_insight/follow_up). Used in backend sidebar. */
  scope?: "user" | "admin"
}

export function NotificationDropdown({ scope = "user" }: NotificationDropdownProps) {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const { state } = useSidebar()
  const isCollapsed = state === "collapsed"
  const [hasMarkedAsRead, setHasMarkedAsRead] = useState(false)

  useEffect(() => {
    fetchNotifications()
    const interval = setInterval(fetchNotifications, 30000)
    return () => clearInterval(interval)
  }, [scope])

  // Mark all as read when user opens the bell (runs in open callback so it always fires for admin and regular users)
  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    if (!open) {
      setHasMarkedAsRead(false)
      return
    }
    if (hasMarkedAsRead) return
    setHasMarkedAsRead(true)
    const mark = scope === "admin" ? markAllAdminNotificationsAsRead : markAllNotificationsAsRead
    mark()
      .then(() => fetchNotifications())
      .catch((err) => {
        console.error("Error marking notifications as read:", err)
        setHasMarkedAsRead(false)
      })
  }

  const fetchNotifications = async () => {
    try {
      const data = scope === "admin" ? await getAdminNotifications() : await getNotifications()
      setNotifications(data.notifications || [])
    } catch (error) {
      console.error("Error fetching notifications:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const unreadCount = notifications.filter(n => !n.read).length

  const markAllAsRead = async () => {
    try {
      const mark = scope === "admin" ? markAllAdminNotificationsAsRead : markAllNotificationsAsRead
      await mark()
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
      await fetchNotifications()
    } catch (error) {
      console.error("Error marking all notifications as read:", error)
    }
  }

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)

    if (diffInSeconds < 60) return "Just now"
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`
    if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)} days ago`
    
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
    })
  }

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "ticket":
        return Ticket
      case "system":
        return Settings
      case "user":
        return User
      case "monetization":
      case "plan_change":
        return DollarSign
      case "lead":
        return UserSearch
      case "ai_insight":
        return Brain
      case "follow_up":
        return CalendarClock
      default:
        return Bell
    }
  }

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        {isCollapsed ? (
          <SidebarMenuButton
            tooltip="Notifications"
            className="relative"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-500 flex items-center justify-center z-10">
                <span className="text-[10px] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              </span>
            )}
            <span>Notifications</span>
          </SidebarMenuButton>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className="relative h-8 w-8"
            title="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-500 flex items-center justify-center z-10">
                <span className="text-[10px] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              </span>
            )}
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="font-semibold">Notifications</h3>
          <Link
            href={scope === "admin" ? "/backend" : "/notifications"}
            onClick={() => handleOpenChange(false)}
            className="text-sm text-primary hover:underline"
          >
            {scope === "admin" ? "Dashboard" : "View all"}
          </Link>
        </div>
        <ScrollArea className="h-[400px]">
          {isLoading ? (
            <div className="p-4 text-center text-sm text-muted-foreground">
              Loading...
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-4 text-center text-sm text-muted-foreground">
              No notifications
            </div>
          ) : (
            <div className="divide-y">
              {notifications.slice(0, 10).map((notification) => (
                <div
                  key={notification.id}
                  className={cn(
                    "flex items-start gap-3 p-4",
                    !notification.read && "bg-accent/50"
                  )}
                >
                  <div className="h-8 w-8 shrink-0 rounded-full bg-muted flex items-center justify-center">
                    {(() => {
                      const Icon = getNotificationIcon(notification.type)
                      return <Icon className="h-4 w-4 text-muted-foreground" />
                    })()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium line-clamp-1">
                        {notification.title}
                      </p>
                      {!notification.read && (
                        <span className="h-2 w-2 rounded-full bg-red-500 shrink-0 mt-1.5" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                      {notification.title.includes("Patch notes") 
                        ? (notification.description.length > 100 
                            ? notification.description.substring(0, 100) + "..." 
                            : notification.description)
                        : notification.description}
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {formatTimeAgo(notification.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}
