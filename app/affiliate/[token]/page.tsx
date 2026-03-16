"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DollarSign, Users, TrendingUp } from "lucide-react"
import { showToast } from "@/lib/utils/toast"
import { cn } from "@/lib/utils"

interface AffiliateStats {
  name: string
  discountCode: string
  commissionRateTier1: number
  commissionRateTier2: number | null
  tier1Threshold: number
  totalRevenue: number
  totalCommissions: number
  unpaidCommissions: number
  totalCommissionsPaid: number
  lastPaidAt: string | null
  referralCount: number
  unpaidReferralCount: number
  firstReferralDate: string | null
  lastReferralDate: string | null
  currentTier: number
  currentCommissionRate: number
  referrals: Array<{
    id: string
    payment_date: string
    amount_paid: number
    amount_display?: number
    plan_id: string
    billing_interval: string
    commission?: number
  }>
}

export default function AffiliateTrackingPage() {
  const params = useParams()
  const token = params.token as string
  const [stats, setStats] = useState<AffiliateStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return

    const fetchStats = async () => {
      try {
        const response = await fetch(`/api/affiliate/${token}`)
        if (!response.ok) {
          if (response.status === 404) {
            setError("Affiliate tracking link not found")
          } else {
            setError("Failed to load affiliate stats")
          }
          return
        }

        const data = await response.json()
        setStats(data)
      } catch (error) {
        console.error("Error fetching affiliate stats:", error)
        setError("Failed to load affiliate stats")
      } finally {
        setLoading(false)
      }
    }

    fetchStats()
  }, [token])

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "N/A"
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-4 md:p-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <Card>
            <CardHeader>
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-4 w-96 mt-2" />
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-24" />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  if (error || !stats) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Error</CardTitle>
            <CardDescription>{error || "Affiliate stats not found"}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{stats.name}</h1>
          <p className="text-muted-foreground mt-1">Affiliate Dashboard</p>
          <p className="text-sm text-muted-foreground mt-4">
            Share your referral link (homepage with discount applied when they sign up):
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
            <span className="text-sm text-muted-foreground">Discount Code:</span>
            <button
              type="button"
              onClick={() => {
                if (stats.discountCode && navigator.clipboard?.writeText) {
                  navigator.clipboard.writeText(stats.discountCode)
                  showToast("Code copied to clipboard", "success")
                }
              }}
              className={cn(
                "text-sm font-medium text-primary transition-colors",
                "hover:underline cursor-pointer focus:outline-none focus:underline"
              )}
            >
              {stats.discountCode}
            </button>
            <span className="text-sm text-muted-foreground">Share Your Affiliate Link:</span>
            <button
              type="button"
              onClick={() => {
                const url = typeof window !== "undefined" && token
                  ? `${window.location.origin}/?affiliate=${encodeURIComponent(token)}`
                  : ""
                if (url && navigator.clipboard?.writeText) {
                  navigator.clipboard.writeText(url)
                  showToast("Copied to clipboard", "success")
                }
              }}
              className={cn(
                "text-sm font-medium text-primary transition-colors break-all text-left",
                "hover:underline cursor-pointer focus:outline-none focus:underline"
              )}
            >
              {typeof window !== "undefined" && token
                ? `${window.location.origin}/?affiliate=${token}`
                : "—"}
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Referrals</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.referralCount}</div>
              <p className="text-xs text-muted-foreground">
                Successful conversions
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(stats.totalRevenue)}</div>
              <p className="text-xs text-muted-foreground">
                Generated from referrals
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Unpaid Commissions</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{formatCurrency(stats.unpaidCommissions)}</div>
              <p className="text-xs text-muted-foreground">
                Since {stats.lastPaidAt ? new Date(stats.lastPaidAt).toLocaleDateString() : "start"}
                {stats.unpaidReferralCount > 0 && ` • ${stats.unpaidReferralCount} referrals`}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Commissions</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(stats.totalCommissions)}</div>
              <p className="text-xs text-muted-foreground">
                All-time • Paid: {formatCurrency(stats.totalCommissionsPaid)}
                {stats.lastPaidAt && (
                  <> • Last paid: {new Date(stats.lastPaidAt).toLocaleDateString()}</>
                )}
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle>Commission Structure</CardTitle>
                <CardDescription>Your commission rates based on referral count</CardDescription>
              </div>
              <div className="text-right">
                <div className="text-lg font-semibold">Tier {stats.currentTier}</div>
                <p className="text-sm text-muted-foreground">
                  {stats.currentCommissionRate.toFixed(1)}% commission rate
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <div className="font-medium">Tier 1</div>
                    <div className="text-sm text-muted-foreground">
                      First {stats.tier1Threshold} active subscribers
                    </div>
                  </div>
                  <Badge variant={stats.currentTier === 1 ? "default" : "secondary"}>
                    {stats.commissionRateTier1}% Commission
                    {stats.currentTier === 1 && " (Current)"}
                  </Badge>
                </div>
                {stats.commissionRateTier2 && (
                  <>
                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <div className="font-medium">Tier 2</div>
                        <div className="text-sm text-muted-foreground">
                          Next {stats.tier1Threshold} active subscribers ({stats.tier1Threshold + 1}-{stats.tier1Threshold * 2})
                        </div>
                      </div>
                      <Badge variant={stats.currentTier === 2 ? "default" : "secondary"}>
                        {stats.commissionRateTier1 + stats.commissionRateTier2}% Commission
                        {stats.currentTier === 2 && " (Current)"}
                      </Badge>
                    </div>
                    {stats.currentTier > 2 && (
                      <div className="flex items-center justify-between p-4 border rounded-lg bg-primary/5">
                        <div>
                          <div className="font-medium">Tier {stats.currentTier} (Current)</div>
                          <div className="text-sm text-muted-foreground">
                            {((stats.currentTier - 1) * stats.tier1Threshold) + 1}+ active subscribers
                          </div>
                        </div>
                        <Badge variant="default">
                          {stats.currentCommissionRate.toFixed(1)}% Commission
                        </Badge>
                      </div>
                    )}
                    {stats.referralCount < stats.tier1Threshold && (
                      <p className="text-sm text-muted-foreground">
                        {stats.tier1Threshold - stats.referralCount} more active subscribers until Tier 2 ({stats.commissionRateTier1 + stats.commissionRateTier2}% commission)
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Referrals</CardTitle>
            <CardDescription>Your recent successful referrals</CardDescription>
          </CardHeader>
          <CardContent>
            {stats.referrals.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No referrals yet. Share your discount code to get started!
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Commission</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.referrals.map((referral) => {
                    const commission = referral.commission ?? 0
                    return (
                      <TableRow key={referral.id}>
                        <TableCell>{formatDate(referral.payment_date)}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {referral.plan_id === "early_adopter" ? "Early Adopter" : referral.plan_id === "starter" ? "Starter" : referral.plan_id === "growth" ? "Growth" : referral.plan_id === "business" ? "Business" : referral.plan_id} ({referral.billing_interval})
                          </Badge>
                        </TableCell>
                        <TableCell>{formatCurrency(referral.amount_display ?? parseFloat(referral.amount_paid.toString()))}</TableCell>
                        <TableCell className="font-semibold text-primary">
                          {formatCurrency(commission)}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
