import { NextRequest, NextResponse } from "next/server"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import { saveSearchRun } from "@/lib/supabase/queries/search-runs"
import { searchWebsitesGoogle, searchWebsitesMock, getRejectedLeadsBuffer, clearRejectedLeadsBuffer } from "@/lib/services/website-search"
import { getUserSettings } from "@/lib/supabase/queries/settings"
import type { SearchCriteria, WebsiteLead } from "@/lib/seekter/types"

interface SearchResult {
  results: WebsiteLead[]
  rejectedLeads: any[]
}

async function searchWebsites(criteria: SearchCriteria, aiModel?: string): Promise<SearchResult> {
  // Check if we have API keys configured
  const googleApiKey = process.env.NEXT_PUBLIC_GOOGLE_SEARCH_API_KEY
  const googleEngineId = process.env.NEXT_PUBLIC_GOOGLE_SEARCH_ENGINE_ID
  const openaiApiKey = process.env.OPENAI_API_KEY

  // Use real API if keys are available, otherwise use mock
  if (googleApiKey && googleEngineId) {
    try {
      const results = await searchWebsitesGoogle(criteria, {
        apiKey: googleApiKey,
        engineId: googleEngineId,
        openaiApiKey,
        aiModel,
      })
      const rejectedLeads = getRejectedLeadsBuffer()
      return { results, rejectedLeads }
    } catch (error) {
      console.error("Error with Google Search API, falling back to mock:", error)
      // Fall back to mock on error
      const results = await searchWebsitesMock(criteria)
      return { results, rejectedLeads: [] }
    }
  }

  // Use mock data if no API keys
  const results = await searchWebsitesMock(criteria)
  return { results, rejectedLeads: [] }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const criteria = body as SearchCriteria

    // Get user email for rejected leads (admin tracking)
    const { data: { user } } = await supabase.auth.getUser()
    const userEmail = user?.email || null

    // Get user settings for AI model
    const settings = await getUserSettings(userId, supabase)
    const aiModel = settings?.aiModel || "auto"

    // Perform search with AI filtering
    const { results, rejectedLeads } = await searchWebsites(criteria, aiModel)

    // Save search run
    // Only include lead IDs that are valid UUIDs (leads saved to database)
    // Mock results have temporary string IDs, so we'll save an empty array
    const leadIds = results
      .map((lead) => lead.id)
      .filter((id) => {
        // Check if it's a valid UUID format
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        return uuidRegex.test(id)
      })
    
    // Pass actual results count (not just saved lead IDs count)
    await saveSearchRun(userId, "website", criteria, leadIds, results.length, supabase)

    // Save rejected leads to database for analytics
    if (rejectedLeads.length > 0) {
      console.log(`[Rejected Leads] Attempting to save ${rejectedLeads.length} rejected leads`)
      
      const rejectedLeadsData = rejectedLeads
        .filter((lead) => {
          // Ensure we only save leads with valid rejection reasons
          if (!lead.rejectionReason || lead.rejectionReason.trim() === '') {
            console.warn(`[Rejected Leads] Skipping lead without rejection reason: ${lead.websiteUrl}`)
            return false
          }
          return true
        })
        .map((lead) => ({
          user_id: userId,
          user_email: userEmail, // For admin tracking - which user has most rejected leads
          source: lead.source,
          business_name: lead.businessName,
          website_url: lead.websiteUrl,
          rejection_reason: lead.rejectionReason || 'Unknown rejection reason', // Fallback to ensure never null
          rejection_stage: lead.rejectionStage,
          confidence_score: lead.confidenceScore,
          ai_decision: lead.aiDecision,
          ai_reason: lead.aiReason,
          ai_confidence: lead.aiConfidence,
          search_niche: criteria.niche,
          search_city: criteria.city,
          tags: ['website lead'], // Tag to identify this as a website lead
        }))

      const { data, error: insertError } = await supabase.from("rejected_leads").insert(rejectedLeadsData).select()
      
      if (insertError) {
        console.error("[Rejected Leads] Error saving rejected leads:", insertError)
        console.error("[Rejected Leads] Error details:", JSON.stringify(insertError, null, 2))
        // Don't fail the whole request if rejected leads fail to save
      } else {
        console.log(`[Rejected Leads] Successfully saved ${data?.length || rejectedLeads.length} rejected leads to database`)
      }
    } else {
      console.log("[Rejected Leads] No rejected leads to save")
    }

    return NextResponse.json({ 
      results,
      rejectedCount: rejectedLeads.length 
    })
  } catch (error: any) {
    console.error("Search websites error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to search websites" },
      { status: getErrorStatus(error) }
    )
  }
}

