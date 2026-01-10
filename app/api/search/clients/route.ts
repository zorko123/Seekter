import { NextRequest, NextResponse } from "next/server"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import { saveSearchRun } from "@/lib/supabase/queries/search-runs"
import { getUserSettings } from "@/lib/supabase/queries/settings"
import { searchClientsGoogleMaps, searchClientsMock, getRejectedClientLeads } from "@/lib/services/client-search"
import type { SearchCriteria, NoWebsiteLead } from "@/lib/seekter/types"

async function searchClients(criteria: SearchCriteria, aiModel?: string): Promise<NoWebsiteLead[]> {
  // Check for Google Maps API key
  const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  const openaiApiKey = process.env.OPENAI_API_KEY

  // Try Google Maps if available
  if (googleMapsApiKey) {
    try {
      return await searchClientsGoogleMaps(criteria, {
        apiKey: googleMapsApiKey,
        openaiApiKey,
        aiModel,
      })
    } catch (error) {
      console.error("Error with Google Maps API, falling back to mock:", error)
      // Fall back to mock on error
      return await searchClientsMock(criteria)
    }
  }

  // Use mock data if no API key
  return await searchClientsMock(criteria)
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const criteria = body as SearchCriteria

    // Get user settings for AI model
    const settings = await getUserSettings(userId, supabase)
    const aiModel = settings?.aiModel || "auto"

    // Get user email for tracking
    const { data: { user } } = await supabase.auth.getUser()
    const userEmail = user?.email || null

    // Perform search with AI filtering
    const results = await searchClients(criteria, aiModel)

    // Get rejected leads from the search
    const rejectedLeads = getRejectedClientLeads()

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
    await saveSearchRun(userId, "no-website", criteria, leadIds, results.length, supabase)

    // Save rejected leads to database for analytics
    if (rejectedLeads.length > 0) {
      console.log(`[Rejected Leads] Attempting to save ${rejectedLeads.length} rejected client leads`)
      
      const rejectedLeadsData = rejectedLeads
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
        console.log(`[Rejected Leads] Successfully saved ${data?.length || rejectedLeads.length} rejected client leads to database`)
      }
    } else {
      console.log("[Rejected Leads] No rejected client leads to save")
    }

    return NextResponse.json({ 
      results,
      rejectedCount: rejectedLeads.length 
    })
  } catch (error: any) {
    console.error("Search clients error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to search clients" },
      { status: getErrorStatus(error) }
    )
  }
}
