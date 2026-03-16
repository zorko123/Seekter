"use client"

import { useState, useEffect, useRef } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { checkIsAdmin } from "@/lib/api/admin"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import UnauthorizedPage from "@/components/app/UnauthorizedPage"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { ClipboardList, Gift, Share2 } from "lucide-react"

type AppType = "refer_and_earn" | "share_and_reward"

interface Application {
  id: string
  type: AppType
  userId: string | null
  email: string
  name: string | null
  postUrl: string | null
  createdAt: string
}

export default function BackendApplicationsPage() {
  const { user, loading: authLoading } = useAuth()
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [isChecking, setIsChecking] = useState(true)
  const [applications, setApplications] = useState<Application[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const hasCheckedAdmin = useRef(false)

  useEffect(() => {
    if (authLoading || hasCheckedAdmin.current) return

    const checkAdmin = async () => {
      if (!user) {
        setIsAdmin(false)
        setIsChecking(false)
        return
      }
      hasCheckedAdmin.current = true
      try {
        const adminStatus = await checkIsAdmin()
        setIsAdmin(adminStatus)
        if (adminStatus) fetchApplications()
      } catch {
        setIsAdmin(false)
      } finally {
        setIsChecking(false)
      }
    }

    checkAdmin()
  }, [user, authLoading])

  const fetchApplications = async () => {
    try {
      setIsLoading(true)
      const res = await fetch("/api/admin/applications")
      if (!res.ok) throw new Error("Failed to load")
      const data = await res.json()
      setApplications(data.applications || [])
    } catch {
      setApplications([])
    } finally {
      setIsLoading(false)
    }
  }

  if (authLoading || isChecking || isAdmin === null) {
    return (
      <div className="p-4 md:p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!isAdmin) {
    return <UnauthorizedPage />
  }

  const typeLabel = (type: AppType) =>
    type === "refer_and_earn" ? "Refer & Earn" : "Share & Get Rewarded"

  const typeBadgeVariant = (type: AppType) =>
    type === "refer_and_earn" ? "default" : "secondary"

  return (
    <div className="p-4 md:p-6 space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5" />
            Applications
          </CardTitle>
          <CardDescription>
            Refer & Earn and Share & Get Rewarded submissions from the navbar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-64 w-full rounded-lg" />
          ) : applications.length === 0 ? (
            <p className="text-muted-foreground text-sm py-8 text-center">
              No applications yet.
            </p>
          ) : (
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Post URL</TableHead>
                    <TableHead className="text-right">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {applications.map((app) => (
                    <TableRow key={app.id}>
                      <TableCell>
                        <Badge variant={typeBadgeVariant(app.type)} className="gap-1">
                          {app.type === "refer_and_earn" ? (
                            <Gift className="h-3 w-3" />
                          ) : (
                            <Share2 className="h-3 w-3" />
                          )}
                          {typeLabel(app.type)}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">{app.email}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {app.name || "—"}
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate">
                        {app.postUrl ? (
                          <a
                            href={app.postUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline truncate block"
                          >
                            {app.postUrl}
                          </a>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground text-sm whitespace-nowrap">
                        {new Date(app.createdAt).toLocaleString(undefined, {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
