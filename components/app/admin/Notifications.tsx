"use client"

import { useState, useEffect, useImperativeHandle, forwardRef } from "react"
import { getAdminNotifications, markNotificationAsRead, markAllAdminNotificationsAsRead, type Notification } from "@/lib/api/notifications"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Bell, CheckCheck } from "lucide-react"
import { showToast } from "@/lib/utils/toast"
import { Skeleton } from "@/components/ui/skeleton"

export interface NotificationsHandle {
  unreadCount: number
  markAllAsRead: () => Promise<void>
}

interface NotificationsProps {
  onUnreadCountChange?: (count: number) => void
  onTabOpened?: (unreadIds: string[]) => void
  unreadOnOpen?: Set<string>
  isTabActive?: boolean
}

export const Notifications = forwardRef<NotificationsHandle, NotificationsProps>(({ onUnreadCountChange, onTabOpened, unreadOnOpen = new Set(), isTabActive = false }, ref) => {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [hasNotifiedTabOpened, setHasNotifiedTabOpened] = useState(false)

  useEffect(() => {
    fetchNotifications()
    // Refresh every 30 seconds
    const interval = setInterval(fetchNotifications, 30000)
    return () => clearInterval(interval)
  }, [])

  const unreadCount = notifications.filter(n => !n.read).length

  const fetchNotifications = async () => {
    try {
      const data = await getAdminNotifications()
      setNotifications(data.notifications || [])
    } catch (error: any) {
      console.error("Error fetching notifications:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAdminNotificationsAsRead()
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
      if (onUnreadCountChange) {
        onUnreadCountChange(0)
      }
    } catch (error: any) {
      showToast(error.message || "Failed to mark all as read", "error")
    }
  }

  useImperativeHandle(ref, () => ({
    unreadCount,
    markAllAsRead: handleMarkAllAsRead,
  }))

  // When tab becomes active, capture which notifications are unread (before marking as read)
  // and then mark all as read
  useEffect(() => {
    if (isTabActive && !hasNotifiedTabOpened && notifications.length > 0 && !isLoading) {
      // First, capture unread IDs for red background
      const unreadIds = notifications
        .filter(n => !n.read)
        .map(n => n.id)
      
      if (unreadIds.length > 0 && onTabOpened) {
        onTabOpened(unreadIds)
      }
      
      // Then mark all as read
      const hasUnread = notifications.some(n => !n.read)
      if (hasUnread) {
        handleMarkAllAsRead()
      }
      
      setHasNotifiedTabOpened(true)
    }
    
    // Reset when tab becomes inactive
    if (!isTabActive) {
      setHasNotifiedTabOpened(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTabActive, notifications, hasNotifiedTabOpened, isLoading])

  // Update unread count when notifications change
  useEffect(() => {
    const unread = notifications.filter(n => !n.read).length
    if (onUnreadCountChange) {
      onUnreadCountChange(unread)
    }
  }, [notifications, onUnreadCountChange])

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      await markNotificationAsRead(notificationId)
      setNotifications(prev => {
        const updated = prev.map(n => n.id === notificationId ? { ...n, read: true } : n)
        // Update unread count callback
        if (onUnreadCountChange) {
          const unread = updated.filter(n => !n.read).length
          onUnreadCountChange(unread)
        }
        return updated
      })
    } catch (error: any) {
      showToast(error.message || "Failed to mark notification as read", "error")
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Notifications</CardTitle>
              <CardDescription>
                System notifications and ticket updates
              </CardDescription>
            </div>
            {unreadCount > 0 && (
              <div className="flex items-center gap-2">
                <Badge variant="default">{unreadCount} unread</Badge>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleMarkAllAsRead}
                  className="gap-2"
                >
                  <CheckCheck className="h-4 w-4" />
                  Mark all as read
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Bell className="h-12 w-12 text-muted-foreground/50" />
              <h3 className="mt-4 text-lg font-semibold">No Notifications</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                You're all caught up! New notifications will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {notifications.map((notification) => {
                // Show red background if this notification was unread when tab opened
                // (even if it's been marked as read since then, until page refresh)
                const wasUnreadOnOpen = unreadOnOpen.has(notification.id)
                const isUnread = !notification.read
                
                return (
                <div
                  key={notification.id}
                  className={`flex items-start gap-4 p-4 rounded-lg border transition-colors ${
                    wasUnreadOnOpen
                      ? "bg-red-500/10 border-red-500/30"
                      : notification.read
                      ? "bg-card"
                      : "bg-primary/5 border-primary/20"
                  }`}
                >
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <h4 className="font-medium">{notification.title}</h4>
                        <p className="text-sm text-muted-foreground mt-1">
                          {notification.description}
                        </p>
                        <p className="text-xs text-muted-foreground mt-2">
                          {(() => {
                            try {
                              const date = new Date(notification.createdAt)
                              if (isNaN(date.getTime())) {
                                return "Invalid Date"
                              }
                              return date.toLocaleString("en-US", {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            } catch {
                              return "Invalid Date"
                            }
                          })()}
                        </p>
                      </div>
                      {!notification.read && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleMarkAsRead(notification.id)}
                          className="shrink-0"
                        >
                          Mark as read
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
})

Notifications.displayName = "Notifications"
