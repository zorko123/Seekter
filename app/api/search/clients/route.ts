import { NextRequest, NextResponse } from "next/server"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import { saveSearchRun } from "@/lib/supabase/queries/search-runs"
import { getUserSettings } from "@/lib/supabase/queries/settings"
import { searchClientsGoogleMaps, getRejectedClientLeads, NoLeadsFoundError } from "@/lib/services/client-search"
import { checkCanPerformAction } from "@/lib/subscription/check"
import { incrementUsage } from "@/lib/subscription/increment-usage"
import { saveSearchResults } from "@/lib/supabase/queries/leads"
import type { SearchCriteria, ClientLead } from "@/lib/seekter/types"

async function searchClients(criteria: SearchCriteria, aiModel?: string, maxApiCallsPerScan?: number | null): Promise<{ results: ClientLead[]; apiCallsUsed: number; nextPageToken: string | null }> {
  const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  const openaiApiKey = process.env.OPENAI_API_KEY

  if (!googleMapsApiKey) {
    throw new Error("Search is not configured. Missing API key.")
  }

  try {
    return await searchClientsGoogleMaps(criteria, {
      apiKey: googleMapsApiKey,
      openaiApiKey,
      aiModel,
      maxApiCallsPerScan: maxApiCallsPerScan || undefined,
    })
  } catch (error: any) {
    if (error instanceof NoLeadsFoundError || error.name === "NoLeadsFoundError") {
      throw error
    }
    console.error("Search clients error:", error)
    throw new Error("Search failed. Please try again later.")
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const criteria = body as SearchCriteria

    // Check subscription and usage limits
    const scanCheck = await checkCanPerformAction(userId, "client_scan")
    if (!scanCheck.allowed) {
      return NextResponse.json(
        { error: scanCheck.reason || "Usage limit exceeded", upgradeRequired: true },
        { status: 403 }
      )
    }

    // Get subscription status to check max leads per scan
    const { getSubscriptionStatus } = await import("@/lib/subscription/check")
    const subscriptionStatus = await getSubscriptionStatus(userId)
    
    // Validate maxResults doesn't exceed plan limit (skip for admins/unlimited)
    const maxResults = criteria.maxResults || 10
    if (
      subscriptionStatus.limits.clientMaxLeadsPerScan !== Infinity &&
      maxResults > subscriptionStatus.limits.clientMaxLeadsPerScan
    ) {
      return NextResponse.json(
        { 
          error: `Your plan allows a maximum of ${subscriptionStatus.limits.clientMaxLeadsPerScan} leads per scan. Please upgrade to increase this limit.`,
          upgradeRequired: true 
        },
        { status: 403 }
      )
    }

    // Get user settings for AI model
    const settings = await getUserSettings(userId, supabase)
    const aiModel = settings?.aiModel || "auto"

    // Get max API calls per scan from subscription
    const maxApiCallsPerScan = subscriptionStatus.limits.clientMaxApiCallsPerScan === Infinity 
      ? null 
      : subscriptionStatus.limits.clientMaxApiCallsPerScan

    // Get user email for tracking
    const { data: { user } } = await supabase.auth.getUser()
    const userEmail = user?.email || null

    // Target number of non-duplicate leads to find
    const targetLeads = maxResults
    let allSavedLeads: ClientLead[] = []
    let totalDuplicateCount = 0
    let totalRejectedLeads: any[] = []
    let searchCriteria = { ...criteria }
    let remainingApiCalls = maxApiCallsPerScan || 5 // Track remaining API calls available (respect plan limit)
    let hasMoreResults = true
    let lastNextPageToken: string | null = null

    // Loop until we have enough non-duplicate leads or hit limits
    let consecutiveDuplicateSearches = 0
    const maxConsecutiveDuplicates = 3 // Stop if we get 3 searches in a row with all duplicates
    
    while (allSavedLeads.length < targetLeads && hasMoreResults && remainingApiCalls > 0) {
      // Calculate how many more leads we need
      const remainingNeeded = targetLeads - allSavedLeads.length
      searchCriteria.maxResults = Math.max(remainingNeeded, 5) // Search for at least 5 to avoid too many small searches

      // Allow the inner search to use as many API calls as needed (up to plan limit) to fill remainingNeeded leads
      const apiCallsForThisSearch = remainingApiCalls

      // Perform search with AI filtering (uses up to apiCallsForThisSearch calls to get remainingNeeded leads)
      const { results, apiCallsUsed, nextPageToken } = await searchClients(searchCriteria, aiModel, apiCallsForThisSearch)
      if (nextPageToken) lastNextPageToken = nextPageToken
      
      // Deduct actual API calls used from remaining budget
      remainingApiCalls -= apiCallsUsed

      // Get rejected leads from this search
      const rejectedLeads = getRejectedClientLeads()
      totalRejectedLeads.push(...rejectedLeads)

      if (results.length === 0) {
        hasMoreResults = false
        break
      }

      // Save results (this filters duplicates against user's existing leads)
      const savedResults = await saveSearchResults(
        userId,
        results,
        "find-clients",
        supabase,
        userEmail,
        criteria.niche || null,
        criteria.city || null
      )

      // Track duplicates
      const duplicateCount = results.length - savedResults.length
      totalDuplicateCount += duplicateCount

      // Add saved leads to our collection
      allSavedLeads.push(...(savedResults as ClientLead[]))

      // Only assume no more results when this batch returned nothing
      if (results.length === 0) {
        hasMoreResults = false
      }

      // If all results were duplicates, increment counter
      if (savedResults.length === 0 && results.length > 0) {
        consecutiveDuplicateSearches++
        if (consecutiveDuplicateSearches >= maxConsecutiveDuplicates) {
          // Too many consecutive duplicate searches, likely all remaining results are duplicates
          console.log(`[Client Search] Stopping after ${consecutiveDuplicateSearches} consecutive searches with all duplicates`)
          break
        }
        continue
      } else {
        // Reset counter if we got at least one new lead
        consecutiveDuplicateSearches = 0
      }
      
      // Stop if we've used all API calls
      if (remainingApiCalls <= 0) {
        console.log(`[Client Search] Reached API call limit, stopping search`)
        break
      }
    }

    // If no leads were saved after all the searching, throw error
    if (allSavedLeads.length === 0) {
      const maxApiCallsUsed = maxApiCallsPerScan || 5
      const reason = remainingApiCalls <= 0
        ? `exhausted ${maxApiCallsUsed} API calls`
        : totalRejectedLeads.length > 0 || totalDuplicateCount > 0
        ? `all results were filtered, rejected, or duplicates`
        : `no results found`
      throw new NoLeadsFoundError(
        `No leads found after ${reason}. Please adjust your search criteria or navigate to lead navigation.`
      )
    }

    // Increment usage counters
    await incrementUsage(userId, "client_scan", 1)
    
    // Count only good leads (not rejected) for usage tracking
    const goodLeadsCount = allSavedLeads.length
    if (goodLeadsCount > 0) {
      await incrementUsage(userId, "client_leads", goodLeadsCount)
    }

    // Save search run
    // Only include lead IDs that are valid UUIDs (leads saved to database)
    const leadIds = allSavedLeads
      .map((lead) => lead.id)
      .filter((id) => {
        // Check if it's a valid UUID format
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        return uuidRegex.test(id)
      })
    
    // Pass actual results count (not just saved lead IDs count)
    await saveSearchRun(userId, "client", criteria, leadIds, allSavedLeads.length, supabase)

    // Save rejected leads to database for analytics
    if (totalRejectedLeads.length > 0) {
      console.log(`[Rejected Leads] Attempting to save ${totalRejectedLeads.length} rejected client leads`)
      
      const rejectedLeadsData = totalRejectedLeads
        .filter((lead) => {
          // Ensure we only save leads with valid rejection reasons
          if (!lead.rejectionReason || lead.rejectionReason.trim() === '') {
            console.warn(`[Rejected Leads] Skipping client lead without rejection reason: ${lead.businessName}`)
            return false
          }
          return true
        })
        .map((lead) => ({
          user_id: userId,
          user_email: userEmail, // For admin tracking - which user has most rejected leads
          source: lead.source,
          business_name: lead.businessName,
          website_url: lead.websiteUrl || null,
          rejection_reason: lead.rejectionReason || 'Unknown rejection reason', // Fallback to ensure never null
          rejection_stage: lead.rejectionStage,
          confidence_score: lead.confidenceScore,
          ai_decision: lead.aiDecision,
          ai_reason: lead.aiReason,
          ai_confidence: lead.aiConfidence,
          search_niche: criteria.niche,
          search_city: criteria.city,
          tags: ['client lead'], // Tag to identify this as a client lead
        }))

      const { data, error: insertError } = await supabase.from("rejected_leads").insert(rejectedLeadsData).select()
      
      if (insertError) {
        console.error("[Rejected Leads] Error saving rejected client leads:", insertError)
        console.error("[Rejected Leads] Error details:", JSON.stringify(insertError, null, 2))
        // Don't fail the whole request if rejected leads fail to save
      } else {
        console.log(`[Rejected Leads] Successfully saved ${data?.length || totalRejectedLeads.length} rejected client leads to database`)
      }
    } else {
      console.log("[Rejected Leads] No rejected client leads to save")
    }

    return NextResponse.json({ 
      results: allSavedLeads,
      rejectedCount: totalRejectedLeads.length,
      duplicateCount: totalDuplicateCount,
      continuation: lastNextPageToken ? { criteria, pageToken: lastNextPageToken } : null,
    })
  } catch (error: any) {
    console.error("Search clients error:", error)
    
    // If it's a NoLeadsFoundError, pass it through with a special status
    if (error instanceof NoLeadsFoundError || error.name === "NoLeadsFoundError") {
      return NextResponse.json(
        { error: error.message, isNoLeadsFound: true },
        { status: 404 } // Use 404 to indicate "not found"
      )
    }
    
    const message = error.message || "Failed to search clients"
    const status = message.includes("Search is not configured") ? 503 : getErrorStatus(error)
    return NextResponse.json({ error: message }, { status })
  }
}
