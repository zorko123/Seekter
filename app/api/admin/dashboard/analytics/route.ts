import { NextRequest, NextResponse } from "next/server"
import { getAnalyticsClient, getPropertyId } from "@/lib/analytics/ga4-client"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const period = searchParams.get("period") || "7d" // 7d, 30d, 3m

    // Calculate date range based on period
    const now = new Date()
    let startDate: Date
    let endDate = new Date(now)
    
    if (period === "7d") {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    } else if (period === "30d") {
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    } else if (period === "3m") {
      startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
    } else {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    }

    // Format dates for GA4 API (YYYY-MM-DD)
    const startDateStr = startDate.toISOString().split("T")[0]
    const endDateStr = endDate.toISOString().split("T")[0]

    const analytics = getAnalyticsClient()
    const propertyId = getPropertyId()

    // Fetch multiple metrics in parallel
    const [
      visitorsResponse,
      activeUsersResponse,
      sessionsResponse,
      referrersResponse,
    ] = await Promise.all([
      // Total visitors (users) over time
      analytics.runReport({
        property: `properties/${propertyId}`,
        dateRanges: [
          {
            startDate: startDateStr,
            endDate: endDateStr,
          },
        ],
        dimensions: [{ name: "date" }],
        metrics: [
          { name: "totalUsers" },
          { name: "newUsers" },
        ],
        orderBys: [{ dimension: { dimensionName: "date" } }],
      }),

      // Daily active users
      analytics.runReport({
        property: `properties/${propertyId}`,
        dateRanges: [
          {
            startDate: startDateStr,
            endDate: endDateStr,
          },
        ],
        metrics: [{ name: "activeUsers" }],
      }),

      // Sessions and average session duration
      analytics.runReport({
        property: `properties/${propertyId}`,
        dateRanges: [
          {
            startDate: startDateStr,
            endDate: endDateStr,
          },
        ],
        metrics: [
          { name: "sessions" },
          { name: "averageSessionDuration" },
          { name: "screenPageViews" },
        ],
      }),

      // Top referrers
      analytics.runReport({
        property: `properties/${propertyId}`,
        dateRanges: [
          {
            startDate: startDateStr,
            endDate: endDateStr,
          },
        ],
        dimensions: [{ name: "sessionSource" }],
        metrics: [{ name: "sessions" }],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: 10,
      }),
    ])

    // Process visitors data for chart
    const visitorsData: { date: string; visitors: number }[] = []
    if (visitorsResponse[0]?.rows) {
      visitorsResponse[0].rows.forEach((row) => {
        const date = row.dimensionValues?.[0]?.value
        const visitors = parseInt(row.metricValues?.[0]?.value || "0", 10)
        if (date) {
          visitorsData.push({
            date,
            visitors,
          })
        }
      })
    }

    // Get total visitors
    const totalVisitors = visitorsData.reduce((sum, day) => sum + day.visitors, 0)

    // Get daily active users
    const dailyActiveUsers = parseInt(
      activeUsersResponse[0]?.rows?.[0]?.metricValues?.[0]?.value || "0",
      10
    )

    // Get sessions and average session duration
    const sessions = parseInt(
      sessionsResponse[0]?.rows?.[0]?.metricValues?.[0]?.value || "0",
      10
    )
    const avgSessionDurationSeconds = parseFloat(
      sessionsResponse[0]?.rows?.[0]?.metricValues?.[1]?.value || "0"
    )
    const totalClicks = parseInt(
      sessionsResponse[0]?.rows?.[0]?.metricValues?.[2]?.value || "0",
      10
    )

    // Format average session duration
    const avgSessionMinutes = Math.floor(avgSessionDurationSeconds / 60)
    const avgSessionSeconds = Math.floor(avgSessionDurationSeconds % 60)
    const avgSessionFormatted = `${avgSessionMinutes}m ${avgSessionSeconds}s`

    // Process referrers
    const referrers: { name: string; value: number }[] = []
    if (referrersResponse[0]?.rows) {
      referrersResponse[0].rows.forEach((row) => {
        const source = row.dimensionValues?.[0]?.value || "Direct"
        const sessions = parseInt(row.metricValues?.[0]?.value || "0", 10)
        referrers.push({
          name: source === "(direct)" ? "Direct" : source,
          value: sessions,
        })
      })
    }

    // Get top 4 affiliate codes (we'll still use database for this)
    // This is separate from GA4 since affiliate codes are tracked in our payments table
    const { createAdminClient } = await import("@/lib/supabase/admin-server")
    const supabase = createAdminClient()

    const { data: payments } = await supabase
      .from("payments")
      .select("discount_code, user_id, payment_status")
      .not("discount_code", "is", null)
      .eq("payment_status", "completed")

    const { data: userProfiles } = await supabase
      .from("user_profiles")
      .select("user_id, subscription_status, subscription_type")
      .in("subscription_type", ["starter", "growth", "business"])
      .eq("subscription_status", "active")

    const payingUserIds = new Set((userProfiles || []).map((p) => p.user_id))
    const affiliateStats = new Map<string, number>()

    payments?.forEach((payment) => {
      if (payment.discount_code && payingUserIds.has(payment.user_id)) {
        const code = payment.discount_code.toUpperCase()
        affiliateStats.set(code, (affiliateStats.get(code) || 0) + 1)
      }
    })

    const topAffiliates = Array.from(affiliateStats.entries())
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4)

    return NextResponse.json({
      totalVisitors,
      dailyActiveUsers,
      totalClicks,
      sessions,
      avgSessionFormatted,
      referrers: referrers.slice(0, 4), // Top 4 referrers
      topAffiliates,
      visitorsData,
    })
  } catch (error: any) {
    console.error("Error in analytics API:", error)
    
    // If GA4 is not configured, return error message
    if (error.message?.includes("credentials") || error.message?.includes("property")) {
      return NextResponse.json(
        {
          error: "Google Analytics not configured",
          message: error.message,
        },
        { status: 503 }
      )
    }

    return NextResponse.json(
      { error: "Internal server error", message: error.message },
      { status: 500 }
    )
  }
}
