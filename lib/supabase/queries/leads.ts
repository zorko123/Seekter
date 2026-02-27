import { supabase } from "../client"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { Lead, WebsiteLead, ClientLead } from "@/lib/seekter/types"
import { normalizeDomain } from "@/lib/services/url-classifier"

export async function getLeads(
  userId: string, 
  filters?: {
    source?: "website" | "client"
    status?: string
    searchQuery?: string
    isSaved?: boolean
    resultSource?: "find-websites" | "find-clients"
  },
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  let query = db
    .from("leads")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })

  if (filters?.source) {
    query = query.eq("source", filters.source)
  }

  if (filters?.status) {
    query = query.eq("status", filters.status)
  }

  if (filters?.searchQuery) {
    query = query.or(
      `business_name.ilike.%${filters.searchQuery}%,category.ilike.%${filters.searchQuery}%`
    )
  }

  // Filter by saved status
  if (filters?.isSaved !== undefined) {
    query = query.eq("is_saved", filters.isSaved)
  }

  // Filter by result source (find-websites or find-clients)
  if (filters?.resultSource) {
    query = query.eq("result_source", filters.resultSource)
  }

  const { data, error } = await query

  if (error) throw error

  return data?.map(transformLeadFromDB) || []
}

// Get search results for Find Websites page
export async function getWebsiteResults(
  userId: string,
  client?: SupabaseClient<any>
) {
  return getLeads(userId, { isSaved: false, resultSource: "find-websites" }, client)
}

// Get search results for Find Clients page
export async function getClientResults(
  userId: string,
  client?: SupabaseClient<any>
) {
  return getLeads(userId, { isSaved: false, resultSource: "find-clients" }, client)
}

// Get saved leads only
export async function getSavedLeads(
  userId: string, 
  filters?: {
    source?: "website" | "client"
    status?: string
    searchQuery?: string
  },
  client?: SupabaseClient<any>
) {
  return getLeads(userId, { ...filters, isSaved: true }, client)
}

export async function getLeadById(userId: string, leadId: string, client?: SupabaseClient<any>) {
  const db = client || supabase
  const { data, error } = await db
    .from("leads")
    .select("*")
    .eq("id", leadId)
    .eq("user_id", userId)
    .single()

  if (error) throw error
  return data ? transformLeadFromDB(data) : null
}

export async function saveLead(
  userId: string, 
  lead: Omit<Lead, "id" | "createdAt" | "updatedAt">,
  options?: { isSaved?: boolean; resultSource?: "find-websites" | "find-clients" },
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  const isSaved = options?.isSaved ?? true
  const resultSource = options?.resultSource ?? null
  
  // Check for duplicate lead based on website URL or business name + location
  let duplicateCheck = db
    .from("leads")
    .select("id")
    .eq("user_id", userId)
  
  if (lead.source === "website" && "websiteUrl" in lead && lead.websiteUrl) {
    duplicateCheck = duplicateCheck.eq("website_url", lead.websiteUrl)
  } else {
    // For no-website leads, check by business name and location
    duplicateCheck = duplicateCheck
      .eq("business_name", lead.businessName)
      .eq("location", lead.location)
      .eq("source", lead.source)
  }
  
  // Only check duplicates among saved leads
  if (isSaved) {
    duplicateCheck = duplicateCheck.eq("is_saved", true)
  }
  
  const { data: existing, error: checkError } = await duplicateCheck.maybeSingle()
  
  if (checkError && checkError.code !== "PGRST116") {
    // PGRST116 is "not found" which is fine, other errors should be thrown
    throw checkError
  }
  
  if (existing && isSaved) {
    // Throw error to indicate duplicate (only for saved leads)
    const error: any = new Error("This lead already exists")
    error.code = "DUPLICATE_LEAD"
    error.existingId = existing.id
    throw error
  }
  
  const leadData = transformLeadToDB(lead, userId, isSaved, resultSource)

  const { data, error } = await db
    .from("leads")
    .insert(leadData)
    .select()
    .single()

  if (error) throw error
  return transformLeadFromDB(data)
}

// Save multiple search results at once with duplicate detection
export async function saveSearchResults(
  userId: string,
  leads: Omit<Lead, "id" | "createdAt" | "updatedAt">[],
  resultSource: "find-websites" | "find-clients",
  client?: SupabaseClient<any>,
  userEmail?: string | null,
  searchNiche?: string | null,
  searchCity?: string | null
) {
  const db = client || supabase
  
  // Get all existing leads for this user (both saved and unsaved) to check for duplicates
  const { data: existingLeads, error: fetchError } = await db
    .from("leads")
    .select("id, website_url, website, business_name, location, source, is_saved, result_source")
    .eq("user_id", userId)

  if (fetchError) throw fetchError

  // Create lookup maps for efficient duplicate detection
  const websiteUrlMap = new Map<string, string>() // normalized domain -> lead id
  const businessLocationMap = new Map<string, string>() // "business_name|location" -> lead id

  // Build lookup maps from existing leads
  existingLeads?.forEach(lead => {
    // Add website URLs from both website and client leads
    // Check website_url (for website leads) and website (for client leads)
    const websiteUrl = lead.website_url || lead.website
    if (websiteUrl) {
      const normalizedDomain = normalizeDomain(websiteUrl)
      if (!websiteUrlMap.has(normalizedDomain)) {
        websiteUrlMap.set(normalizedDomain, lead.id)
      }
    }
    // Add business name + location for both sources (for cross-source matching)
    const key = `${lead.business_name.toLowerCase().trim()}|${lead.location.toLowerCase().trim()}`
    if (!businessLocationMap.has(key)) {
      businessLocationMap.set(key, lead.id)
    }
  })

  // Separate new leads from duplicates
  const newLeads: Omit<Lead, "id" | "createdAt" | "updatedAt">[] = []
  const duplicateLeads: Array<{ lead: Omit<Lead, "id" | "createdAt" | "updatedAt">; existingId: string; reason: string }> = []

  for (const lead of leads) {
    let isDuplicate = false
    let existingId = ""
    let reason = ""

    // Check for duplicates by website URL (works for both website and client leads with websites)
    // Website leads use websiteUrl, client leads use website
    const websiteUrl = ("websiteUrl" in lead && (lead as WebsiteLead).websiteUrl) 
      ? (lead as WebsiteLead).websiteUrl 
      : ("website" in lead && (lead as ClientLead).website) 
        ? (lead as ClientLead).website 
        : null
    
    if (websiteUrl) {
      const normalizedDomain = normalizeDomain(websiteUrl)
      const existingLeadId = websiteUrlMap.get(normalizedDomain)
      if (existingLeadId) {
        isDuplicate = true
        existingId = existingLeadId
        reason = `Duplicate website: ${normalizedDomain}`
      } else {
        // Add to map to prevent duplicates within the same batch
        websiteUrlMap.set(normalizedDomain, "pending")
      }
    }
    
    // Also check by business name + location (for cross-source matching)
    // This catches cases where a client lead matches a website lead by business name
    if (!isDuplicate) {
      const key = `${lead.businessName.toLowerCase().trim()}|${lead.location.toLowerCase().trim()}`
      const existingLeadId = businessLocationMap.get(key)
      if (existingLeadId) {
        isDuplicate = true
        existingId = existingLeadId
        reason = `Duplicate business: ${lead.businessName} in ${lead.location}`
      } else {
        // Add to map to prevent duplicates within the same batch
        businessLocationMap.set(key, "pending")
      }
    }

    if (isDuplicate) {
      duplicateLeads.push({ lead, existingId, reason })
    } else {
      newLeads.push(lead)
    }
  }

  // Save duplicates to rejected_leads table
  if (duplicateLeads.length > 0) {
    const rejectedLeadsData = duplicateLeads.map(d => {
      const websiteUrl = ("websiteUrl" in d.lead && (d.lead as WebsiteLead).websiteUrl) 
        ? (d.lead as WebsiteLead).websiteUrl 
        : ("website" in d.lead && (d.lead as ClientLead).website) 
          ? (d.lead as ClientLead).website 
          : null
      
      return {
        user_id: userId,
        user_email: userEmail || null,
        source: d.lead.source,
        business_name: d.lead.businessName,
        website_url: websiteUrl || null,
        rejection_reason: "Duplicate",
        rejection_stage: "duplicate" as const,
        search_niche: searchNiche || null,
        search_city: searchCity || null,
        tags: ["duplicate"],
      }
    })

    // Save to rejected_leads (don't fail if this errors)
    try {
      await db.from("rejected_leads").insert(rejectedLeadsData)
    } catch (error) {
      console.error("Error saving duplicates to rejected_leads:", error)
      // Continue execution even if saving duplicates fails
    }
  }

  // Only insert new, non-duplicate leads
  if (newLeads.length === 0) {
    return []
  }

  const leadsData = newLeads.map(lead => transformLeadToDB(lead, userId, false, resultSource))

  const { data, error } = await db
    .from("leads")
    .insert(leadsData)
    .select()

  if (error) throw error

  const savedLeads = data?.map(transformLeadFromDB) || []

  // Return only new leads (duplicates are filtered out and saved to rejected_leads)
  return savedLeads
}

// Mark a search result as saved (move from results to saved leads)
export async function markResultAsSaved(
  userId: string,
  leadId: string,
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  
  // First check if there's already a saved lead with the same website_url or business_name+location
  const { data: existingLead } = await db
    .from("leads")
    .select("*")
    .eq("id", leadId)
    .eq("user_id", userId)
    .single()
    
  if (!existingLead) {
    throw new Error("Lead not found")
  }

  // Check if this is a duplicate (marked with duplicate tag)
  if (existingLead.tags && Array.isArray(existingLead.tags) && existingLead.tags.includes("duplicate")) {
    const error: any = new Error("Cannot save duplicate lead")
    error.code = "DUPLICATE_LEAD"
    throw error
  }
  
  // Check for duplicate in saved leads using normalized domain for websites
  let duplicateCheck = db
    .from("leads")
    .select("id, website_url, business_name, location, source")
    .eq("user_id", userId)
    .eq("is_saved", true)
    .neq("id", leadId)
  
  if (existingLead.source === "website" && existingLead.website_url) {
    // Use normalized domain for duplicate detection
    const normalizedDomain = normalizeDomain(existingLead.website_url)
    const { data: allWebsiteLeads } = await db
      .from("leads")
      .select("id, website_url")
      .eq("user_id", userId)
      .eq("is_saved", true)
      .neq("id", leadId)
      .eq("source", "website")
      .not("website_url", "is", null)
    
    const isDuplicate = allWebsiteLeads?.some(lead => 
      lead.website_url && normalizeDomain(lead.website_url) === normalizedDomain
    )
    
    if (isDuplicate) {
      const error: any = new Error("This lead already exists in your saved leads")
      error.code = "DUPLICATE_LEAD"
      throw error
    }
  } else {
    // For no-website leads, check by business name and location
    const { data: duplicate } = await duplicateCheck
      .eq("business_name", existingLead.business_name)
      .eq("location", existingLead.location)
      .eq("source", existingLead.source)
      .maybeSingle()
    
    if (duplicate) {
      const error: any = new Error("This lead already exists in your saved leads")
      error.code = "DUPLICATE_LEAD"
      error.existingId = duplicate.id
      throw error
    }
  }

  const { data, error } = await db
    .from("leads")
    .update({ is_saved: true, result_source: null })
    .eq("id", leadId)
    .eq("user_id", userId)
    .select()
    .single()

  if (error) throw error
  return transformLeadFromDB(data)
}

// Clear all search results for a specific source
export async function clearSearchResults(
  userId: string,
  resultSource: "find-websites" | "find-clients",
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  
  const { error } = await db
    .from("leads")
    .delete()
    .eq("user_id", userId)
    .eq("is_saved", false)
    .eq("result_source", resultSource)

  if (error) throw error
}

export async function updateLead(
  userId: string,
  leadId: string,
  updates: Partial<Lead>,
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  const updateData: any = {}

  if (updates.notes !== undefined) updateData.notes = updates.notes
  if (updates.status !== undefined) updateData.status = updates.status
  if (updates.tags !== undefined) updateData.tags = updates.tags
  if (updates.opportunityScore !== undefined) updateData.opportunity_score = updates.opportunityScore

  const { data, error } = await db
    .from("leads")
    .update(updateData)
    .eq("id", leadId)
    .eq("user_id", userId)
    .select()
    .single()

  if (error) throw error
  return transformLeadFromDB(data)
}

export async function deleteLead(userId: string, leadId: string, client?: SupabaseClient<any>) {
  const db = client || supabase
  const { error } = await db
    .from("leads")
    .delete()
    .eq("id", leadId)
    .eq("user_id", userId)

  if (error) throw error
}

export async function bulkUpdateLeads(
  userId: string,
  leadIds: string[],
  updates: { status?: string; tags?: string[] },
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  const updateData: any = {}
  if (updates.status !== undefined) updateData.status = updates.status
  if (updates.tags !== undefined) updateData.tags = updates.tags

  const { error } = await db
    .from("leads")
    .update(updateData)
    .in("id", leadIds)
    .eq("user_id", userId)

  if (error) throw error
}

export async function bulkDeleteLeads(
  userId: string,
  leadIds: string[],
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  
  const { error } = await db
    .from("leads")
    .delete()
    .in("id", leadIds)
    .eq("user_id", userId)

  if (error) throw error
}

// Helper functions to transform between DB and app types
export function transformLeadFromDB(dbLead: any): Lead {
  const base = {
    id: dbLead.id,
    businessName: dbLead.business_name,
    phone: dbLead.phone || undefined,
    phoneFromSnippet: dbLead.phone_from_snippet || undefined,
    email: dbLead.email || undefined,
    emailFromSnippet: dbLead.email_from_snippet || undefined,
    location: dbLead.location,
    category: dbLead.category,
    notes: dbLead.notes || "",
    tags: dbLead.tags || [],
    status: dbLead.status || undefined,
    createdAt: dbLead.created_at,
    updatedAt: dbLead.updated_at,
  }

  if (dbLead.source === "website") {
    return {
      ...base,
      source: "website",
      websiteUrl: dbLead.website_url!,
      platform: dbLead.platform as any,
      qualitySignals: dbLead.quality_signals as any,
      technologies: dbLead.technologies as any, // Add technologies
      opportunityScore: dbLead.opportunity_score || dbLead.confidence_score || undefined,
      // AI Verification fields
      aiVerified: dbLead.ai_verified || false,
      aiDecision: dbLead.ai_decision || undefined,
      aiReason: dbLead.ai_reason || undefined,
      aiConfidence: dbLead.ai_confidence !== null && dbLead.ai_confidence !== undefined ? Number(dbLead.ai_confidence) : undefined,
      confidenceScore: dbLead.confidence_score || undefined,
      confidenceTier: dbLead.confidence_tier || undefined,
      scoringBreakdown: dbLead.scoring_breakdown || undefined,
    } as WebsiteLead
  } else {
    const clientLead: ClientLead = {
      ...base,
      source: "client",
      address: dbLead.address!,
      reviewsCount: dbLead.reviews_count || undefined,
      rating: dbLead.rating ? Number(dbLead.rating) : undefined,
      website: dbLead.website || null,
      opportunityScore: dbLead.opportunity_score || dbLead.confidence_score || undefined,
      // AI Verification fields
      aiVerified: dbLead.ai_verified || false,
      aiDecision: dbLead.ai_decision || undefined,
      aiReason: dbLead.ai_reason || undefined,
      aiConfidence: dbLead.ai_confidence !== null && dbLead.ai_confidence !== undefined ? Number(dbLead.ai_confidence) : undefined,
      confidenceScore: dbLead.confidence_score || undefined,
      confidenceTier: dbLead.confidence_tier || undefined,
      scoringBreakdown: dbLead.scoring_breakdown || undefined,
    }
    
    // Parse onlinePresence from JSONB if it exists
    if (dbLead.online_presence) {
      clientLead.onlinePresence = dbLead.online_presence as any
    }
    
    return clientLead
  }
}

function transformLeadToDB(
  lead: Omit<Lead, "id" | "createdAt" | "updatedAt">, 
  userId: string,
  isSaved: boolean = true,
  resultSource: string | null = null
) {
  // Add source tag if not already present
  const existingTags = lead.tags || []
  const sourceTag = lead.source === "website" ? "website lead" : "client lead"
  const tags = existingTags.includes(sourceTag) 
    ? existingTags 
    : [...existingTags, sourceTag]

  const base: any = {
    user_id: userId,
    source: lead.source,
    business_name: lead.businessName,
    phone: lead.phone || null,
    phone_from_snippet: lead.phoneFromSnippet || null,
    email: lead.email || null,
    email_from_snippet: lead.emailFromSnippet || null,
    location: lead.location,
    category: lead.category,
    notes: lead.notes || "",
    tags: tags,
    status: lead.status || null,
    opportunity_score: lead.opportunityScore || null,
    is_saved: isSaved,
    result_source: resultSource,
  }

  if (lead.source === "website" && "websiteUrl" in lead) {
    const websiteLead = lead as WebsiteLead
    base.website_url = websiteLead.websiteUrl
    base.platform = websiteLead.platform
    base.quality_signals = websiteLead.qualitySignals || null
    base.technologies = websiteLead.technologies || null // Add technologies
    // AI Verification fields
    base.ai_verified = lead.aiVerified || false
    base.ai_decision = lead.aiDecision || null
    base.ai_reason = lead.aiReason || null
    base.ai_confidence = lead.aiConfidence || null
    const score = lead.confidenceScore || lead.opportunityScore
    base.confidence_score = score ? Math.min(100, score) : null
    base.confidence_tier = lead.confidenceTier || null
    base.scoring_breakdown = lead.scoringBreakdown || null
  } else {
    const clientLead = lead as ClientLead
    base.address = clientLead.address
    base.reviews_count = clientLead.reviewsCount || null
    base.rating = clientLead.rating || null
    base.website = clientLead.website || null
    base.online_presence = clientLead.onlinePresence || null
    // AI Verification fields (for client leads)
    base.ai_verified = clientLead.aiVerified || false
    base.ai_decision = clientLead.aiDecision || null
    base.ai_reason = clientLead.aiReason || null
    base.ai_confidence = clientLead.aiConfidence || null
    const score = clientLead.confidenceScore || clientLead.opportunityScore
    base.confidence_score = score ? Math.min(100, score) : null
    base.confidence_tier = clientLead.confidenceTier || null
    base.scoring_breakdown = clientLead.scoringBreakdown || null
  }

  return base
}

