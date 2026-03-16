/**
 * Client Search Service
 * 
 * This service searches for businesses without websites (local businesses).
 * Uses Google Maps Places API for real searches.
 */

import type { SearchCriteria, ClientLead, AIDecision, ClientScoringBreakdown } from "@/lib/seekter/types"
import { shouldFilterUrl, isRejectedEmail } from "./url-classifier"
import { evaluateClientLeadWithAI } from "./ai-service"

// Rejected lead interface for tracking
export interface RejectedClientLead {
  id: string
  source: 'client'
  businessName: string
  websiteUrl?: string | null
  rejectionReason: string
  rejectionStage: 'url_filter' | 'html_filter' | 'contact_filter' | 'ai_filter' | 'score_filter'
  confidenceScore?: number
  aiDecision?: AIDecision
  aiReason?: string
  aiConfidence?: number
  createdAt: string
}

// Track rejected leads during search
let rejectedLeadsBuffer: RejectedClientLead[] = []

/**
 * Get rejected leads from the last search
 */
export function getRejectedClientLeads(): RejectedClientLead[] {
  return rejectedLeadsBuffer
}

/**
 * Clear rejected leads buffer (call before new search)
 */
export function clearRejectedClientLeads(): void {
  rejectedLeadsBuffer = []
}

/**
 * Google Maps Place types to filter out (government, non-profits, schools, etc.)
 */
const EXCLUDED_PLACE_TYPES = [
  // Government
  "city_hall",
  "courthouse",
  "local_government_office",
  "government_office",
  "post_office",
  "embassy",
  "fire_station",
  "police",
  
  // Education
  "school",
  "university",
  "primary_school",
  "secondary_school",
  
  // Religious
  "church",
  "mosque",
  "synagogue",
  "hindu_temple",
  "place_of_worship",
  
  // Non-profits / Public services
  "library",
  "hospital",
  "pharmacy", // Often part of hospitals
  "cemetery",
  "funeral_home",
  
  // Public infrastructure
  "subway_station",
  "train_station",
  "bus_station",
  "airport",
  "park",
  "zoo",
  "aquarium",
  "museum",
  "art_gallery", // Often public/non-profit
]

/**
 * Place types that indicate directories, booking platforms, or blogs
 */
const EXCLUDED_PLATFORM_TYPES = [
  "travel_agency", // Booking platforms
  "tour_agency",
  "real_estate_agency", // Often directories
]

/**
 * Check if a place should be filtered out based on its types
 */
function shouldFilterPlace(place: any): { shouldFilter: boolean; reason?: string } {
  const types = place.types || []
  const name = (place.name || "").toLowerCase()
  
  // Check for excluded place types
  for (const type of types) {
    if (EXCLUDED_PLACE_TYPES.includes(type)) {
      return { 
        shouldFilter: true, 
        reason: `Excluded place type: ${type}` 
      }
    }
    
    if (EXCLUDED_PLATFORM_TYPES.includes(type)) {
      return { 
        shouldFilter: true, 
        reason: `Excluded platform type: ${type}` 
      }
    }
  }
  
  // Check name for excluded keywords
  const excludedKeywords = [
    "government", "municipal", "city of", "town of", "county of",
    "school district", "public school", "private school",
    "church", "temple", "mosque", "synagogue",
    "non-profit", "nonprofit", "foundation",
    "library", "museum", "hospital", "clinic",
    "directory", "booking", "platform",
  ]
  
  for (const keyword of excludedKeywords) {
    if (name.includes(keyword)) {
      return { 
        shouldFilter: true, 
        reason: `Excluded keyword in name: ${keyword}` 
      }
    }
  }
  
  // Check website URL if present (filter directories, booking platforms, blogs)
  if (place.website) {
    try {
      if (shouldFilterUrl(place.website)) {
        return { 
          shouldFilter: true, 
          reason: "Website URL matches excluded patterns" 
        }
      }
    } catch {
      // Invalid URL, continue
    }
  }
  
  return { shouldFilter: false }
}

/**
 * Check if a website URL is a social media link (allowed)
 */
function isSocialMediaUrl(url: string): boolean {
  try {
    const urlObj = new URL(url)
    const hostname = urlObj.hostname.toLowerCase()
    
    const socialMediaDomains = [
      "facebook.com",
      "instagram.com",
      "twitter.com",
      "x.com",
      "linkedin.com",
      "youtube.com",
      "tiktok.com",
      "pinterest.com",
      "snapchat.com",
      "whatsapp.com",
    ]
    
    return socialMediaDomains.some(domain => 
      hostname === domain || hostname.endsWith('.' + domain)
    )
  } catch {
    return false
  }
}

/**
 * Detect online presence from place data
 * @param place - Place data from API
 * @param details - Additional details (website, etc.)
 * @param isMock - Whether this is mock data (for generating test data)
 */
function detectOnlinePresence(place: any, details?: { website?: string }, isMock: boolean = false): {
  hasPresence: boolean;
  details: string[];
} {
  const presenceDetails: string[] = []
  
  // Check for website (but only if it's NOT a directory/booking platform)
  const website = place.website || details?.website
  if (website) {
    // Allow social media URLs
    if (isSocialMediaUrl(website)) {
      presenceDetails.push("Social Media")
    } else if (!shouldFilterUrl(website)) {
      // Only count as website if it's not filtered
      presenceDetails.push("Website")
    }
  }
  
  // Check for social media (if available in place data)
  if (place.social_media?.facebook) presenceDetails.push("Facebook")
  if (place.social_media?.instagram) presenceDetails.push("Instagram")
  if (place.social_media?.twitter) presenceDetails.push("Twitter")
  if (place.social_media?.linkedin) presenceDetails.push("LinkedIn")
  
  // Only generate mock presence for mock data
  if (isMock && presenceDetails.length === 0 && Math.random() > 0.3) {
    const socialOptions = ["Facebook", "Instagram", "Twitter"]
    const numSocial = Math.floor(Math.random() * 2) + 1
    for (let i = 0; i < numSocial; i++) {
      presenceDetails.push(socialOptions[Math.floor(Math.random() * socialOptions.length)])
    }
  }
  
  return {
    hasPresence: presenceDetails.length > 0,
    details: presenceDetails,
  }
}

interface ClientSearchOptions {
  apiKey?: string
  openaiApiKey?: string
  aiModel?: string
  maxApiCallsPerScan?: number
}

/**
 * Search for businesses using Google Maps Places API (single page)
 * Returns results from one API call and indicates if more pages are available.
 * Exported for "load more" so we continue from pageToken without duplicates.
 */
export async function searchClientsGoogleMapsPage(
  criteria: SearchCriteria,
  options: ClientSearchOptions,
  pageToken?: string | null
): Promise<{ results: ClientLead[]; nextPageToken?: string | null; totalPlacesProcessed: number }> {
  const { apiKey } = options
  
  if (!apiKey) {
    throw new Error("Google Maps API key is required")
  }

  // Build search query
  const query = [
    criteria.niche,
    criteria.city && `in ${criteria.city}`,
  ]
    .filter(Boolean)
    .join(" ")

  // Use Google Places API (New) v1 - places:searchText
  // Base URL: https://places.googleapis.com/v1/
  // Use POST requests with header-based API key
  const searchUrl = `https://places.googleapis.com/v1/places:searchText`
  
  // Google Places API (New) max pageSize is 20
  const pageSize = 20
  
  const requestBody: any = {
    textQuery: query,
    pageSize: pageSize,
  }
  
  // Add pageToken if provided (for pagination)
  if (pageToken) {
    requestBody.pageToken = pageToken
  }
  
  console.log(`[Google Maps API] Searching for: "${query}"${pageToken ? ` (page token: ${pageToken.substring(0, 20)}...)` : ''}`)
  
  const response = await fetch(searchUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.websiteUri,places.rating,places.userRatingCount,places.types,places.location,places.editorialSummary,places.businessStatus,nextPageToken"
    },
    body: JSON.stringify(requestBody),
  })
  
  if (!response.ok) {
    const errorText = await response.text()
    console.error(`[Google Maps API] HTTP Error: ${response.status} ${response.statusText}`)
    console.error(`[Google Maps API] Response: ${errorText}`)
    throw new Error(`Google Maps API HTTP error: ${response.status} ${response.statusText}`)
  }

  const data = await response.json()
  
  // New API doesn't use status field, check for errors differently
  if (data.error) {
    console.error(`[Google Maps API] API Error:`, data.error)
    throw new Error(`Google Maps API error: ${data.error.message || JSON.stringify(data.error)}`)
  }
  
  const places = data.places || []
  const nextPageToken = data.nextPageToken || null
  console.log(`[Google Maps API] Found ${places.length} results${nextPageToken ? ' (more pages available)' : ' (no more pages)'}`)

  // Process results
  const results: ClientLead[] = []
  const { openaiApiKey, aiModel } = options
  let placesProcessed = 0 // Track total places processed (including filtered)
  
  for (const place of places) {
    placesProcessed++ // Count every place we process, even if filtered
    try {
      const businessName = place.displayName?.text || place.displayName || "Unknown"
      // Extract place ID - new API might return full path like "places/ChIJ..." or just "ChIJ..."
      const placeId = place.id?.replace(/^places\//, "") || place.id
      
      // STAGE 1: Filter out excluded place types (government, schools, churches, etc.)
      // Convert new API types format to old format for filtering
      const placeTypes = place.types || []
      const placeForFiltering = {
        name: businessName,
        types: placeTypes,
        website: place.websiteUri || null,
      }
      
      const filterResult = shouldFilterPlace(placeForFiltering)
      if (filterResult.shouldFilter) {
        console.log(`[Client Search] Filtering out place: ${businessName} - ${filterResult.reason}`)
        addRejectedClientLead({
          businessName,
          websiteUrl: place.websiteUri || null,
          rejectionReason: filterResult.reason || 'Filtered by URL filter',
          rejectionStage: 'url_filter',
        })
        continue
      }
      
      // Get place details for more info (phone, email, etc.)
      const details = await getPlaceDetails(placeId, apiKey)
      const phone = details.phone || place.phoneNumber || null
      // Add phone to details for scoring
      const detailsWithPhone = { ...details, phone }
      
      // Check website - filter out directories, booking platforms, deep links, etc.
      // But allow regular websites and social media
      const website = details.website || place.websiteUri || null
      if (website && shouldFilterUrl(website)) {
        // Reject directories, booking platforms, blogs, deep links, etc.
        console.log(`[Client Search] Filtering out place with excluded website: ${businessName} - ${website}`)
        addRejectedClientLead({
          businessName,
          websiteUrl: website,
          rejectionReason: `Website URL matches excluded patterns (directory/booking platform/deep link): ${website}`,
          rejectionStage: 'url_filter',
        })
        continue
      }
      // Regular websites and social media are allowed - continue processing
      
      // Detect online presence (real API data)
      // Convert new API format to old format for detectOnlinePresence
      const placeForPresence = {
        website: website || undefined,
        formatted_phone_number: phone || undefined,
      }
      const onlinePresence = detectOnlinePresence(placeForPresence, details, false)
      
      // Filter based on onlinePresence criteria (undefined or "all" means no filtering)
      if (criteria.onlinePresence && criteria.onlinePresence !== "all") {
        if (criteria.onlinePresence === "has-online-presence" && !onlinePresence.hasPresence) {
          continue
        }
        if (criteria.onlinePresence === "no-online-presence" && onlinePresence.hasPresence) {
          continue
        }
      }
      
      const address = place.formattedAddress || place.formatted_address || "Unknown"
      const category = criteria.niche || placeTypes[0] || "General"
      
      // Extract description from search results or details
      const description = details.description || place.editorialSummary?.overview || 
        (place.businessStatus && placeTypes.length > 0 
          ? `${place.businessStatus === "OPERATIONAL" ? "Operating" : place.businessStatus} business. Categories: ${placeTypes.slice(0, 3).join(", ")}`
          : undefined)
      
      // Filter rejected emails BEFORE contact check and other processing
      // Rejected emails are completely filtered out - never shown to users
      let validEmail = details.email
      
      if (validEmail && isRejectedEmail(validEmail)) {
        console.log(`[Client Search] Found rejected email pattern: ${validEmail} - filtering out completely (not shown to users)`)
        validEmail = undefined
      }
      
      // STAGE 2: Contact-based filtering
      // Reject if no phone AND no website (can't contact them)
      // Note: Email is not used for contact check in client search (phone OR website is sufficient)
      if (!phone && !website) {
        console.log(`[Client Search] Skipping lead without contact info: ${businessName}`)
        addRejectedClientLead({
          businessName,
          websiteUrl: website,
          rejectionReason: "No contact information available (no phone and no website)",
          rejectionStage: 'contact_filter',
        })
        continue
      }
      
      // STAGE 3: Calculate opportunity score
      // Convert new API format to old format for scoring
      const placeForScoring = {
        user_ratings_total: place.userRatingCount || 0,
        rating: place.rating || 0,
        formatted_address: address,
        types: placeTypes,
      }
      const scoringBreakdown = calculateOpportunityScore(placeForScoring, detailsWithPhone, onlinePresence)
      
      // STAGE 4: AI Verification (if API key available)
      let aiVerification: { decision: AIDecision; reason: string; confidence: number } | null = null
      let aiVerified = false
      
      if (openaiApiKey) {
        try {
          console.log(`[AI Verification] Running AI evaluation for client: ${businessName}`)
          
          // Prepare lead data for AI evaluation (use valid email, not rejected)
          const leadData: ClientLead = {
            id: `temp-${Date.now()}`,
            source: "client",
            businessName,
            phone,
            email: validEmail, // Use valid email for AI evaluation
            address,
            location: criteria.city || address.split(",")[0],
            category,
              reviewsCount: place.userRatingCount || 0,
            rating: place.rating || 0,
            website,
            notes: "",
            tags: [],
            opportunityScore: scoringBreakdown.total,
            onlinePresence,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }
          
          aiVerification = await evaluateClientLeadWithAI(
            {
              businessName,
              category,
              address,
              phone,
              email: validEmail, // Use valid email for AI evaluation
              reviewsCount: place.userRatingCount || 0,
              rating: place.rating || 0,
              onlinePresence: onlinePresence.details || [],
              description: details.description, // Google Maps description
            },
            {
              apiKey: openaiApiKey,
              model: aiModel || "auto",
            }
          )
          
          if (aiVerification.decision === "REJECT") {
            console.log(`[AI Verification] Lead REJECTED by AI: ${businessName} - ${aiVerification.reason}`)
            // Ensure aiConfidence is within 0-10 range (already 0-10 from AI service)
            const aiConfidence = Math.max(0, Math.min(10, aiVerification.confidence))
            
            addRejectedClientLead({
              businessName,
              websiteUrl: website,
              rejectionReason: aiVerification.reason || "AI determined this is not a potential client",
              rejectionStage: 'ai_filter',
              confidenceScore: scoringBreakdown.total,
              aiDecision: aiVerification.decision,
              aiReason: aiVerification.reason,
              aiConfidence: aiConfidence, // Ensure it's 0-10
            })
            // Don't add to results, but continue to next
            continue
          } else {
            console.log(`[AI Verification] Lead PASSED AI check: ${businessName}`)
            scoringBreakdown.aiDecision = 15 // Bonus for AI pass
            aiVerified = scoringBreakdown.total >= 80 // AI verified if total score >= 80
          }
        } catch (error) {
          console.error(`[AI Verification] Error during AI evaluation for ${businessName}:`, error)
          // On error, continue without AI bonus
          scoringBreakdown.aiDecision = 0
        }
      } else {
        console.log(`[AI Verification] Skipped for ${businessName} - No API Key`)
        scoringBreakdown.aiDecision = 0
      }
      
      // Recalculate total with AI decision (cap at 100)
      scoringBreakdown.total = Math.min(100,
        scoringBreakdown.baseScore +
        scoringBreakdown.reviewsBonus +
        scoringBreakdown.ratingBonus +
        scoringBreakdown.contactBonus +
        scoringBreakdown.onlinePresenceBonus +
        scoringBreakdown.aiDecision
      )
      
      // STAGE 5: Score-based filtering (reject if < 50)
      if (scoringBreakdown.total < 50) {
        console.log(`[Client Search] Rejecting low confidence lead (${scoringBreakdown.total}): ${businessName}`)
        addRejectedClientLead({
          businessName,
          websiteUrl: website,
          rejectionReason: `Low confidence score: ${scoringBreakdown.total} (minimum required: 50)`,
          rejectionStage: 'score_filter',
          confidenceScore: scoringBreakdown.total,
          aiDecision: aiVerification?.decision,
          aiReason: aiVerification?.reason,
          aiConfidence: aiVerification ? Math.max(0, Math.min(10, aiVerification.confidence)) : undefined,
        })
        continue
      }
      
      // Determine confidence tier
      const confidenceTier = getConfidenceTier(scoringBreakdown.total)
      
      results.push({
        id: `client-${Date.now()}-${results.length}`,
        source: "client",
        businessName,
        phone: phone || undefined,
        email: validEmail, // Only valid emails - rejected emails are never shown
        address,
        location: criteria.city || address.split(",")[0],
        category,
        reviewsCount: place.userRatingCount || 0,
        rating: place.rating ? Number(place.rating) : undefined,
        website,
        notes: "",
        tags: [],
        opportunityScore: scoringBreakdown.total,
        confidenceScore: scoringBreakdown.total,
        confidenceTier,
        scoringBreakdown,
        onlinePresence,
        // AI Verification fields
        aiVerified,
        aiDecision: aiVerification?.decision,
        aiReason: aiVerification?.reason,
              aiConfidence: aiVerification ? Math.max(0, Math.min(10, aiVerification.confidence)) : undefined, // Already 0-10, just clamp it
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      
      // Don't break here - we'll handle maxResults in the paginated wrapper
    } catch (error) {
      console.error(`[Client Search] Error processing place ${place.id}:`, error)
      // Continue with next result
    }
  }

  return { results, nextPageToken, totalPlacesProcessed: placesProcessed }
}

/**
 * Custom error for when no leads are found after extensive searching
 */
export class NoLeadsFoundError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "NoLeadsFoundError"
  }
}

/**
 * Search for businesses using Google Maps Places API
 * Keeps searching until we get exactly maxResults good leads (or run out of results)
 * Stops after 100 places processed or 5 API calls if no leads found
 */
export async function searchClientsGoogleMaps(
  criteria: SearchCriteria,
  options: ClientSearchOptions
): Promise<{ results: ClientLead[]; apiCallsUsed: number; nextPageToken: string | null }> {
  // Clear rejected leads buffer for new search
  clearRejectedClientLeads()

  const maxResults = criteria.maxResults || 20
  const allResults: ClientLead[] = []
  let pageToken: string | null = null
  const maxApiCalls = options.maxApiCallsPerScan || 5 // Use plan limit or default
  const maxPlacesProcessed = Math.max(50, maxApiCalls * 20) // At least 50 places before stopping with no valid leads
  let apiCallCount = 0
  let totalPlacesProcessed = 0
  
  console.log(`[Client Search] Starting search for ${maxResults} leads`)

  while (allResults.length < maxResults && apiCallCount < maxApiCalls && totalPlacesProcessed < maxPlacesProcessed) {
    apiCallCount++
    console.log(`[Client Search] Fetching page ${apiCallCount}, currently have ${allResults.length}/${maxResults} leads, processed ${totalPlacesProcessed} places`)
    
    const pageResult = await searchClientsGoogleMapsPage(criteria, options, pageToken)
    
    // Track total places processed (including filtered ones)
    totalPlacesProcessed += pageResult.totalPlacesProcessed || 0
    
    // Add results from this page
    allResults.push(...pageResult.results)
    
    // Update pagination token
    pageToken = pageResult.nextPageToken || null
    
    console.log(`[Client Search] Page complete: got ${pageResult.results.length} leads, total: ${allResults.length}/${maxResults}, processed ${totalPlacesProcessed} places`)
    
    // If we got no results from this page and no more pages, break
    if (pageResult.results.length === 0 && !pageToken) {
      console.log(`[Client Search] No more results available, stopping search`)
      break
    }
    
    // If we've reached the max, break
    if (allResults.length >= maxResults) {
      console.log(`[Client Search] Reached target of ${maxResults} leads, stopping search`)
      break
    }
    
    // If no more pages, break
    if (!pageToken) {
      console.log(`[Client Search] No more pages available, stopping search`)
      break
    }
    
    // Stop if we've processed 100 places and still have no results
    if (totalPlacesProcessed >= maxPlacesProcessed && allResults.length === 0) {
      console.log(`[Client Search] Processed ${totalPlacesProcessed} places with no valid leads, stopping search`)
      break
    }
  }

  // If no leads found after extensive searching, throw error
  if (allResults.length === 0) {
    const reason = totalPlacesProcessed >= maxPlacesProcessed 
      ? `processed ${totalPlacesProcessed} places`
      : `made ${apiCallCount} API calls`
    throw new NoLeadsFoundError(`No leads found after ${reason}. All results were filtered or rejected. Please adjust your search criteria or navigate to lead navigation.`)
  }

  // Return only the requested number of results; include nextPageToken for "load more" (no duplicates)
  const finalResults = allResults.slice(0, maxResults)
  console.log(`[Client Search] Search complete: returning ${finalResults.length} leads (requested ${maxResults}), used ${apiCallCount} API calls, hasMore: ${!!pageToken}`)
  
  return { results: finalResults, apiCallsUsed: apiCallCount, nextPageToken: pageToken || null }
}

/**
 * Get detailed information about a place
 */
async function getPlaceDetails(
  placeId: string,
  apiKey: string
): Promise<{
  phone?: string
  email?: string
  website?: string
  description?: string
}> {
  try {
    // Use Google Places API (New) v1 - places/{place_id}
    // Base URL: https://places.googleapis.com/v1/
    // Use GET request with header-based API key
    const detailsUrl = `https://places.googleapis.com/v1/places/${placeId}`
    
    const response = await fetch(detailsUrl, {
      method: "GET",
      headers: {
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "nationalPhoneNumber,websiteUri,displayName,formattedAddress,rating,userRatingCount,types,editorialSummary,businessStatus"
      },
    })
    
    if (!response.ok) {
      console.error(`[Google Maps API] Place Details HTTP Error: ${response.status} ${response.statusText}`)
      return {}
    }

    const data = await response.json()
    
    if (data.error) {
      console.error(`[Google Maps API] Place Details API Error:`, data.error)
      return {}
    }

    // Extract description from editorial summary or business status + types
    let description = ""
    if (data.editorialSummary?.overview) {
      description = data.editorialSummary.overview
    } else if (data.businessStatus && data.types) {
      // Fallback: combine business status with types
      const statusText = data.businessStatus === "OPERATIONAL" ? "Operating" : data.businessStatus
      const typesText = data.types.slice(0, 3).join(", ")
      description = `${statusText} business. Categories: ${typesText}`
    } else if (data.types) {
      description = `Categories: ${data.types.slice(0, 3).join(", ")}`
    }

    return {
      phone: data.nationalPhoneNumber || undefined,
      email: undefined, // Email not available in Places API
      website: data.websiteUri || undefined,
      description: description || undefined,
    }
  } catch (error) {
    console.error(`Error getting place details for ${placeId}:`, error)
    return {}
  }
}

/**
 * Calculate opportunity score breakdown for a business
 */
function calculateOpportunityScore(
  place: any,
  details: { website?: string; email?: string; phone?: string },
  onlinePresence?: { hasPresence: boolean; details?: string[] }
): ClientScoringBreakdown {
  const breakdown = {
    baseScore: 50, // Base score for being a business
    reviewsBonus: 0,
    ratingBonus: 0,
    contactBonus: 0,
    onlinePresenceBonus: 0,
    aiDecision: 0,
    total: 50,
  }
  
  // High review count = established business = good opportunity
  if (place.user_ratings_total > 100) breakdown.reviewsBonus = 15
  else if (place.user_ratings_total > 50) breakdown.reviewsBonus = 10
  else if (place.user_ratings_total > 20) breakdown.reviewsBonus = 5
  
  // High rating = successful business = can afford website
  if (place.rating > 4.5) breakdown.ratingBonus = 10
  else if (place.rating > 4.0) breakdown.ratingBonus = 5
  else if (place.rating > 3.5) breakdown.ratingBonus = 2
  
  // Contact info available = easier to reach
  if (details.phone) breakdown.contactBonus += 10
  if (details.email) breakdown.contactBonus += 5
  
  // Online presence (social media) = shows they're active online = good opportunity
  if (onlinePresence?.hasPresence) {
    breakdown.onlinePresenceBonus = 10
  }
  
  // Calculate total
  breakdown.total = Math.min(100, 
    breakdown.baseScore +
    breakdown.reviewsBonus +
    breakdown.ratingBonus +
    breakdown.contactBonus +
    breakdown.onlinePresenceBonus +
    breakdown.aiDecision
  )
  
  return breakdown
}

/**
 * Get confidence tier based on score
 */
function getConfidenceTier(score: number): "high" | "medium" | "low" {
  if (score >= 80) return "high"
  if (score >= 60) return "medium"
  return "low"
}

/**
 * Helper to add a rejected client lead to the buffer
 */
function addRejectedClientLead(params: {
  businessName: string
  websiteUrl?: string | null
  rejectionReason: string
  rejectionStage: RejectedClientLead['rejectionStage']
  confidenceScore?: number
  aiDecision?: AIDecision
  aiReason?: string
  aiConfidence?: number
}): void {
  rejectedLeadsBuffer.push({
    id: `rejected-client-${Date.now()}-${rejectedLeadsBuffer.length}`,
    source: 'client',
    businessName: params.businessName,
    websiteUrl: params.websiteUrl || null,
    rejectionReason: params.rejectionReason,
    rejectionStage: params.rejectionStage,
    confidenceScore: params.confidenceScore,
    aiDecision: params.aiDecision,
    aiReason: params.aiReason,
    aiConfidence: params.aiConfidence,
    createdAt: new Date().toISOString(),
  })
}
