import { NextRequest, NextResponse } from "next/server"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import { saveSearchRun } from "@/lib/supabase/queries/search-runs"
import { searchWebsitesGoogleOnePage, getRejectedLeadsBuffer } from "@/lib/services/website-search"
import { getUserSettings } from "@/lib/supabase/queries/settings"
import { checkCanPerformAction } from "@/lib/subscription/check"
import { incrementUsage } from "@/lib/subscription/increment-usage"
import { saveSearchResults } from "@/lib/supabase/queries/leads"
import type { SearchCriteria, WebsiteLead } from "@/lib/seekter/types"

/**
 * Load more website leads from the same search (next page).
 * Uses 1 scan and adds leads to usage; continues from previous "start" so no duplicates.
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const { criteria, start }: { criteria: SearchCriteria; start: number } = body

    if (!criteria || typeof start !== "number" || start < 1) {
      return NextResponse.json({ error: "Missing or invalid criteria or start" }, { status: 400 })
    }

    const scanCheck = await checkCanPerformAction(userId, "website_scan")
    if (!scanCheck.allowed) {
      return NextResponse.json(
        { error: scanCheck.reason || "Usage limit exceeded", upgradeRequired: true },
        { status: 403 }
      )
    }

    const { getSubscriptionStatus } = await import("@/lib/subscription/check")
    const subscriptionStatus = await getSubscriptionStatus(userId)
    const maxApiCallsPerScan = subscriptionStatus.limits.websiteMaxApiCallsPerScan === Infinity
      ? null
      : subscriptionStatus.limits.websiteMaxApiCallsPerScan

    const googleApiKey = process.env.NEXT_PUBLIC_GOOGLE_SEARCH_API_KEY
    const googleEngineId = process.env.NEXT_PUBLIC_GOOGLE_SEARCH_ENGINE_ID
    const openaiApiKey = process.env.OPENAI_API_KEY
    if (!googleApiKey || !googleEngineId) {
      return NextResponse.json({ error: "Search is not configured." }, { status: 503 })
    }

    const settings = await getUserSettings(userId, supabase)
    const aiModel = settings?.aiModel || "auto"

    const { results, nextStart, hasMore } = await searchWebsitesGoogleOnePage(
      { ...criteria, maxResults: 10 },
      {
        apiKey: googleApiKey,
        engineId: googleEngineId,
        openaiApiKey,
        aiModel,
        maxApiCallsPerScan: maxApiCallsPerScan ?? 10,
      },
      start
    )

    const { data: { user } } = await supabase.auth.getUser()
    const userEmail = user?.email || null

    const savedResults = await saveSearchResults(
      userId,
      results,
      "find-websites",
      supabase,
      userEmail,
      criteria.niche || null,
      criteria.city || null
    )

    await incrementUsage(userId, "website_scan", 1)
    const goodLeadsCount = savedResults.length
    if (goodLeadsCount > 0) {
      await incrementUsage(userId, "website_leads", goodLeadsCount)
    }

    const leadIds = (savedResults as WebsiteLead[])
      .map((lead) => lead.id)
      .filter((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    await saveSearchRun(userId, "website", criteria, leadIds, savedResults.length, supabase)

    const rejectedLeads = getRejectedLeadsBuffer()
    return NextResponse.json({
      results: savedResults,
      continuation: nextStart != null ? { criteria, start: nextStart } : null,
      hasMore: !!nextStart && hasMore,
      rejectedCount: rejectedLeads.length,
    })
  } catch (error: any) {
    console.error("Load more websites error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to load more" },
      { status: getErrorStatus(error) }
    )
  }
}
