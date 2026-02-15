"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { DollarSign, Users, Activity, TrendingUp } from "lucide-react"
import { DashboardOverview } from "./DashboardOverview"
import { RecentSales } from "./RecentSales"

interface OverviewStats {
  totalRevenue: { value: number; mrr?: number; change: number; changeType: "increase" | "decrease" }
  activationRate: { value: number; change: number; changeType: "increase" | "decrease" }
  activeAccounts: { value: number; change: number; changeType: "increase" | "decrease" }
  totalLeads: { value: number; change: number; changeType: "increase" | "decrease" }
}

export function OverviewTabContent() {
  const [stats, setStats] = useState<OverviewStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeChart, setActiveChart] = useState<'revenue' | 'subscribers'>('revenue')

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await fetch("/api/admin/dashboard/overview")
        if (response.ok) {
          const data = await response.json()
          setStats(data)
        } else {
          console.error("Failed to fetch overview stats")
        }
      } catch (error) {
        console.error("Error fetching overview stats:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchStats()
  }, [])

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  }

  const formatNumber = (value: number) => {
    return new Intl.NumberFormat("en-US").format(value)
  }

  const formatChange = (change: number, changeType: "increase" | "decrease") => {
    const sign = changeType === "increase" ? "+" : ""
    return `${sign}${change.toFixed(1)}%`
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-4" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-32 mb-2" />
                <Skeleton className="h-3 w-40" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
          <Card className="col-span-1 lg:col-span-4">
            <CardHeader>
              <Skeleton className="h-6 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[350px]" />
            </CardContent>
          </Card>
          <Card className="col-span-1 lg:col-span-3">
            <CardHeader>
              <Skeleton className="h-6 w-32" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[350px]" />
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats ? formatCurrency(stats.totalRevenue.value) : "$0.00"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats && `${formatChange(stats.totalRevenue.change, stats.totalRevenue.changeType)} from last month`}
            </p>
            {stats?.totalRevenue.mrr !== undefined && (
              <p className="text-xs text-muted-foreground mt-1">
                MRR: {formatCurrency(stats.totalRevenue.mrr)}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Activation Rate</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats ? `${stats.activationRate.value.toFixed(1)}%` : "0%"}
            </div>
            <p className="text-xs text-muted-foreground">
              {stats && `${formatChange(stats.activationRate.change, stats.activationRate.changeType)} from last month`}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Accounts</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats ? formatNumber(stats.activeAccounts.value) : "0"}
            </div>
            <p className="text-xs text-muted-foreground">
              {stats && `${formatChange(stats.activeAccounts.change, stats.activeAccounts.changeType)} from last month`}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Leads Generated</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats ? formatNumber(stats.totalLeads.value) : "0"}
            </div>
            <p className="text-xs text-muted-foreground">
              {stats && `${formatChange(stats.totalLeads.change, stats.totalLeads.changeType)} from last month`}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Overview Graph and Recent Sales */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
        <Card className="col-span-1 lg:col-span-4">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Overview</CardTitle>
              <DashboardOverview showTabsOnly activeChart={activeChart} onChartChange={setActiveChart} />
            </div>
          </CardHeader>
          <CardContent className="ps-2">
            <DashboardOverview showChartOnly activeChart={activeChart} onChartChange={setActiveChart} />
          </CardContent>
        </Card>
        <Card className="col-span-1 lg:col-span-3">
          <CardHeader>
            <CardTitle>Recent Sales</CardTitle>
            <CardDescription>Latest subscribers</CardDescription>
          </CardHeader>
          <CardContent>
            <RecentSales />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
