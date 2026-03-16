import { NextRequest, NextResponse } from "next/server"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import { saveSearchRun } from "@/lib/supabase/queries/search-runs"
import { searchClientsGoogleMapsPage, getRejectedClientLeads } from "@/lib/services/client-search"
import { getUserSettings } from "@/lib/supabase/queries/settings"
import { checkCanPerformAction } from "@/lib/subscription/check"
import { incrementUsage } from "@/lib/subscription/increment-usage"
import { saveSearchResults } from "@/lib/supabase/queries/leads"
import type { SearchCriteria, ClientLead } from "@/lib/seekter/types"

/**
 * Load more client leads from the same search (next page).
 * Uses 1 scan and adds leads to usage; continues from pageToken so no duplicates.
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const { criteria, pageToken }: { criteria: SearchCriteria; pageToken: string } = body

    if (!criteria || !pageToken || typeof pageToken !== "string") {
      return NextResponse.json({ error: "Missing or invalid criteria or pageToken" }, { status: 400 })
    }

    const scanCheck = await checkCanPerformAction(userId, "client_scan")
    if (!scanCheck.allowed) {
      return NextResponse.json(
        { error: scanCheck.reason || "Usage limit exceeded", upgradeRequired: true },
        { status: 403 }
      )
    }

    const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
    const openaiApiKey = process.env.OPENAI_API_KEY
    if (!googleMapsApiKey) {
      return NextResponse.json({ error: "Search is not configured." }, { status: 503 })
    }

    const settings = await getUserSettings(userId, supabase)
    const aiModel = settings?.aiModel || "auto"
    const { getSubscriptionStatus } = await import("@/lib/subscription/check")
    const subscriptionStatus = await getSubscriptionStatus(userId)
    const maxApiCallsPerScan = subscriptionStatus.limits.clientMaxApiCallsPerScan === Infinity
      ? null
      : subscriptionStatus.limits.clientMaxApiCallsPerScan

    const pageResult = await searchClientsGoogleMapsPage(
      { ...criteria, maxResults: 20 },
      {
        apiKey: googleMapsApiKey,
        openaiApiKey,
        aiModel,
        maxApiCallsPerScan: maxApiCallsPerScan ?? 5,
      },
      pageToken
    )

    const { data: { user } } = await supabase.auth.getUser()
    const userEmail = user?.email || null

    const savedResults = await saveSearchResults(
      userId,
      pageResult.results,
      "find-clients",
      supabase,
      userEmail,
      criteria.niche || null,
      criteria.city || null
    )

    await incrementUsage(userId, "client_scan", 1)
    const goodLeadsCount = savedResults.length
    if (goodLeadsCount > 0) {
      await incrementUsage(userId, "client_leads", goodLeadsCount)
    }

    const leadIds = (savedResults as ClientLead[])
      .map((lead) => lead.id)
      .filter((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    await saveSearchRun(userId, "client", criteria, leadIds, savedResults.length, supabase)

    const rejectedLeads = getRejectedClientLeads()
    return NextResponse.json({
      results: savedResults,
      continuation: pageResult.nextPageToken ? { criteria, pageToken: pageResult.nextPageToken } : null,
      hasMore: !!pageResult.nextPageToken,
      rejectedCount: rejectedLeads.length,
    })
  } catch (error: any) {
    console.error("Load more clients error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to load more" },
      { status: getErrorStatus(error) }
    )
  }
}
