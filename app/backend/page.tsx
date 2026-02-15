"use client"

import { useState, useEffect, useRef } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { checkIsAdmin } from "@/lib/api/admin"
import { getAdminNotifications } from "@/lib/api/notifications"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Shield } from "lucide-react"
import UnauthorizedPage from "@/components/app/UnauthorizedPage"
import { OverviewTabContent } from "@/components/app/admin/OverviewTabContent"
import { Analytics } from "@/components/app/admin/Analytics"
import { Notifications, type NotificationsHandle } from "@/components/app/admin/Notifications"

export default function BackendPage() {
  const { user, loading: authLoading } = useAuth()
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [isChecking, setIsChecking] = useState(true)
  const [activeTab, setActiveTab] = useState("overview")
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0)
  const notificationsRef = useRef<NotificationsHandle>(null)

  useEffect(() => {
    const checkAdmin = async () => {
      if (authLoading) return
      
      if (!user) {
        setIsAdmin(false)
        setIsChecking(false)
        return
      }

      try {
        const adminStatus = await checkIsAdmin()
        setIsAdmin(adminStatus)
      } catch (error) {
        console.error("Error checking admin status:", error)
        setIsAdmin(false)
      } finally {
        setIsChecking(false)
      }
    }

    checkAdmin()
  }, [user, authLoading])

  // Fetch notification count once when page loads
  useEffect(() => {
    if (!user || !isAdmin || isChecking) return

    const fetchNotificationCount = async () => {
      try {
        const data = await getAdminNotifications()
        const unreadCount = (data.notifications || []).filter((n: any) => !n.read).length
        setUnreadNotificationCount(unreadCount)
      } catch (error) {
        console.error("Error fetching notification count:", error)
      }
    }

    fetchNotificationCount()
  }, [user, isAdmin, isChecking])

  // Track which notification IDs were unread when tab was first opened
  const [unreadOnOpen, setUnreadOnOpen] = useState<Set<string>>(new Set())
  
  useEffect(() => {
    if (activeTab !== "notifications") {
      // Reset when switching away from notifications tab
      setUnreadOnOpen(new Set())
    }
  }, [activeTab])

  if (authLoading || isChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="space-y-4">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-10 w-full" />
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!user || !isAdmin) {
    return <UnauthorizedPage />
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
      </div>
      
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <div className="w-full overflow-x-auto pb-2">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="notifications">
              Notifications
              {unreadNotificationCount > 0 && (
                <Badge variant="destructive" className="ml-2">
                  {unreadNotificationCount}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </div>
        
        <TabsContent value="overview" className="space-y-4">
          <OverviewTabContent />
        </TabsContent>
        
        <TabsContent value="analytics" className="space-y-4">
          <Analytics />
        </TabsContent>
        
        <TabsContent value="notifications" className="space-y-4">
          <Notifications 
            ref={notificationsRef}
            onUnreadCountChange={(count) => setUnreadNotificationCount(count)}
            onTabOpened={(unreadIds) => {
              // Track which notifications were unread when tab was opened
              setUnreadOnOpen(new Set(unreadIds))
            }}
            unreadOnOpen={unreadOnOpen}
            isTabActive={activeTab === "notifications"}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
