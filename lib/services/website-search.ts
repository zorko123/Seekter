/**
 * Website Search Service
 * 
 * This service searches for businesses with websites and analyzes them.
 * Currently uses mock data - replace with real API integration.
 */

import type { SearchCriteria, WebsiteLead, ScoringBreakdown, ConfidenceTier, AIDecision, WebsiteRedFlag } from "@/lib/seekter/types"
import { NoLeadsFoundError } from "./client-search"
import { 
  classifyUrl, 
  shouldFilterUrl, 
  getSocialMediaPlatform, 
  normalizeDomain, 
  normalizeUrl,
  hasGovernmentHtmlContent,
  isRejectedEmail,
  isPlaceholderEmail,
  getUrlRejectionReason
} from "./url-classifier"
import { 
  evaluateLeadWithAI, 
  extractTextSummary, 
  extractPageTitle, 
  extractMetaDescription 
} from "./ai-service"
import { detectTechnologies } from "./tech-detector"

interface WebsiteSearchOptions {
  apiKey?: string
  engineId?: string
  openaiApiKey?: string
  aiModel?: string
  maxApiCallsPerScan?: number
}

// Rejected lead interface for tracking
export interface RejectedLead {
  id: string
  source: 'website'
  businessName: string
  websiteUrl: string
  rejectionReason: string
  rejectionStage: 'url_filter' | 'html_filter' | 'contact_filter' | 'ai_filter' | 'score_filter'
  confidenceScore?: number
  aiDecision?: AIDecision
  aiReason?: string
  aiConfidence?: number
  createdAt: string
}

// Track rejected leads during search
let rejectedLeadsBuffer: RejectedLead[] = []

export function getRejectedLeadsBuffer(): RejectedLead[] {
  return [...rejectedLeadsBuffer]
}

export function clearRejectedLeadsBuffer(): void {
  rejectedLeadsBuffer = []
}

/** Penalty only for agency_footer; may_need_update and might_be_fresh are informational (no penalty) */
const AGENCY_FOOTER_PENALTY = 5

/**
 * Detect signals from page HTML (footer / body text).
 * - agency_footer: "designed by", "built by", etc. (may be harder to convert) — applies penalty
 * - may_need_update: copyright year 2+ years old — good lead for redesign, no penalty
 * - might_be_fresh: copyright current or last year — recently updated, informational only
 */
function detectWebsiteRedFlags(html: string | null): { flags: WebsiteRedFlag[]; penalty: number } {
  const flags: WebsiteRedFlag[] = []
  if (!html || html.length < 50) return { flags, penalty: 0 }
  const lower = html.toLowerCase()
  const footerLike = lower.slice(-8000)
  const agencyPatterns = [
    /designed\s+by\s+/i,
    /built\s+by\s+/i,
    /website\s+by\s+/i,
    /created\s+by\s+/i,
    /developed\s+by\s+/i,
    /powered\s+by\s+[\w\s]+(?:agency|studio|design|web)/i,
    /©\s*\d{4}\s*[-–]\s*[\w\s]+(?:agency|design|studio)/i,
  ]
  const hasAgency = agencyPatterns.some((p) => p.test(footerLike) || p.test(lower))
  if (hasAgency) flags.push("agency_footer")

  const currentYear = new Date().getFullYear()
  const copyrightYears = lower.match(/©\s*(\d{4})|copyright\s*©?\s*(\d{4})|\(c\)\s*(\d{4})/gi)
  if (copyrightYears) {
    let foundYear = false
    for (const m of copyrightYears) {
      const yearMatch = m.match(/(\d{4})/)
      if (yearMatch) {
        const y = parseInt(yearMatch[1], 10)
        if (y >= 2000 && y <= currentYear) {
          foundYear = true
          if (currentYear - y >= 2) {
            flags.push("may_need_update")
          } else {
            flags.push("might_be_fresh")
          }
          break
        }
      }
    }
  }
  const penalty = flags.includes("agency_footer") ? AGENCY_FOOTER_PENALTY : 0
  return { flags: [...new Set(flags)], penalty }
}

/**
 * Search for websites using Google Custom Search API (single page)
 * Now includes AI verification and comprehensive confidence scoring
 */
async function searchWebsitesGooglePage(
  criteria: SearchCriteria,
  options: WebsiteSearchOptions,
  start: number = 1,
  seenDomains: Set<string> = new Set()
): Promise<{ results: WebsiteLead[]; hasMore: boolean; totalResults: number; totalResultsProcessed: number }> {
  const { apiKey, engineId, openaiApiKey, aiModel } = options
  
  if (!apiKey || !engineId) {
    throw new Error("Google Search API key and Engine ID are required")
  }

  // Build search query
  const query = [
    criteria.niche,
    criteria.city && `in ${criteria.city}`,
    criteria.platform && criteria.platform !== "Any" && `site:${getPlatformDomain(criteria.platform)}`,
  ]
    .filter(Boolean)
    .join(" ")

  // Call Google Custom Search API with pagination
  // Google Custom Search API allows max 10 results per page
  const numResults = 10
  const searchUrl = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${engineId}&q=${encodeURIComponent(query)}&num=${numResults}&start=${start}`
  
  const response = await fetch(searchUrl)
  if (!response.ok) {
    throw new Error(`Google Search API error: ${response.statusText}`)
  }

  const data = await response.json()
  
  // Check if there are more results available
  // Google Custom Search API returns totalResults as a string
  const totalResultsStr = data.searchInformation?.totalResults || "0"
  const totalResults = parseInt(totalResultsStr.replace(/,/g, "")) || 0
  const currentStart = data.queries?.request?.[0]?.startIndex || start
  const itemsReturned = data.items?.length || 0
  
  // Check if there are more results:
  // 1. We got a full page of results (10 items)
  // 2. Total results is greater than what we've seen so far
  // 3. We haven't hit the API limit of 100 results
  const nextStart = currentStart + itemsReturned
  const hasMore = itemsReturned === numResults && nextStart <= 100 && nextStart <= totalResults
  
  // Process results
  const results: WebsiteLead[] = []
  let itemsProcessed = 0 // Track total items processed (including filtered)
  
  for (const item of data.items || []) {
    itemsProcessed++ // Count every item we process, even if filtered
    try {
      const websiteUrl = item.link
      const businessName = item.title || "Unknown Business"
      const snippet = item.snippet || item.htmlSnippet || "" // Google's snippet (fallback for email)
      
      // STAGE 1: URL-based filtering
      if (shouldFilterUrl(websiteUrl)) {
        const reason = getUrlRejectionReason(websiteUrl) || "URL filtered"
        console.log(`Skipping filtered URL: ${websiteUrl} (${reason})`)
        addRejectedLead({
          businessName,
          websiteUrl,
          rejectionReason: reason,
          rejectionStage: 'url_filter',
        })
        continue
      }
      
      // Normalize URL before fetching
      const normalizedUrl = normalizeUrl(websiteUrl)
      const normalizedDomain = normalizeDomain(websiteUrl)
      
      // Check for duplicate domain (deduplicate strictly by normalized domain)
      // Check both current results and seen domains from previous API calls
      const isDuplicateInResults = results.some(existing => 
        normalizeDomain(existing.websiteUrl) === normalizedDomain
      )
      const isDuplicateInSeen = seenDomains.has(normalizedDomain)
      
      if (isDuplicateInResults || isDuplicateInSeen) {
        console.log(`Skipping duplicate domain: ${normalizedDomain}`)
        continue
      }
      
      // Add to seen domains to prevent duplicates in future API calls
      seenDomains.add(normalizedDomain)
      
      // Initialize scoring breakdown
      const scoringBreakdown: ScoringBreakdown = {
        domainTldCheck: 20, // Already passed URL filter
        cleanHomepageUrl: isCleanHomepageUrl(normalizedUrl) ? 10 : 0,
        htmlFetched: 0,
        commercialCtas: 0,
        businessIdentity: 0,
        cmsDetected: 0,
        performanceOk: 0,
        aiDecision: 0,
        total: 0,
      }
      
      // STAGE 2: Fetch and analyze HTML
      const fetchStartTime = Date.now()
      const homepageData = await fetchHomepageHtml(normalizedUrl)
      const fetchDuration = Date.now() - fetchStartTime
      
      let html: string | null = null
      let headers: Record<string, string> = {}
      let htmlFetchFailed = false
      
      if (!homepageData) {
        console.log(`Failed to fetch homepage HTML (will downgrade score): ${normalizedUrl}`)
        htmlFetchFailed = true
      } else {
        html = homepageData.html
        headers = homepageData.headers
        scoringBreakdown.htmlFetched = 10
        
        // Performance check (load < 3s)
        if (fetchDuration < 3000) {
          scoringBreakdown.performanceOk = 5
        }
        
        // Check for placeholder pages - REJECT if found
        if (isPlaceholderPage(html)) {
          console.log(`Rejecting placeholder page: ${normalizedUrl}`)
          addRejectedLead({
            businessName,
            websiteUrl: normalizedUrl,
            rejectionReason: "Placeholder or under construction page",
            rejectionStage: 'html_filter',
          })
          continue
        }
        
        // Check for parked domains - REJECT if found
        if (isParkedDomain(html)) {
          console.log(`Rejecting parked domain: ${normalizedUrl}`)
          addRejectedLead({
            businessName,
            websiteUrl: normalizedUrl,
            rejectionReason: "Parked domain for sale",
            rejectionStage: 'html_filter',
          })
          continue
        }
        
        // Check for government/municipal HTML content - REJECT if found
        if (hasGovernmentHtmlContent(html)) {
          console.log(`Rejecting government/municipal content: ${normalizedUrl}`)
          addRejectedLead({
            businessName,
            websiteUrl: normalizedUrl,
            rejectionReason: "Government or municipal content detected",
            rejectionStage: 'html_filter',
          })
          continue
        }
        
        // Check for commercial CTAs
        if (hasCommercialCTAs(html)) {
          scoringBreakdown.commercialCtas = 15
        }
        
        // Check for contact signals / business identity
        if (hasContactSignals(html)) {
          scoringBreakdown.businessIdentity = 15
        } else {
          console.log(`Rejecting lead without contact signals: ${normalizedUrl}`)
          addRejectedLead({
            businessName,
            websiteUrl: normalizedUrl,
            rejectionReason: "No business contact signals found",
            rejectionStage: 'html_filter',
          })
          continue
        }
      }
      
      // Extract contact info from HTML (primary source)
      const contactInfoFromHtml = html ? extractContactInfo(html) : { phone: undefined, phones: undefined, email: undefined }
      
      // Extract contact info from Google snippet (always try, to show both if different)
      let contactInfoFromSnippet: { phone?: string; phones?: string[]; email?: string } = { phone: undefined, phones: undefined, email: undefined }
      if (snippet) {
        contactInfoFromSnippet = extractContactInfo(snippet)
      }
      
      // Combine all phones from HTML (prioritize HTML phones)
      const allHtmlPhones = contactInfoFromHtml.phones || (contactInfoFromHtml.phone ? [contactInfoFromHtml.phone] : [])
      const allSnippetPhones = contactInfoFromSnippet.phones || (contactInfoFromSnippet.phone ? [contactInfoFromSnippet.phone] : [])
      
      // Merge phones: HTML phones first, then snippet phones (avoid duplicates)
      const mergedPhones: string[] = []
      const seenPhones = new Set<string>()
      
      // Add HTML phones first (they're more reliable)
      for (const phone of allHtmlPhones) {
        const normalized = phone.replace(/\s+/g, "").toLowerCase()
        if (!seenPhones.has(normalized)) {
          mergedPhones.push(phone)
          seenPhones.add(normalized)
        }
      }
      
      // Add snippet phones that aren't duplicates
      for (const phone of allSnippetPhones) {
        const normalized = phone.replace(/\s+/g, "").toLowerCase()
        if (!seenPhones.has(normalized)) {
          mergedPhones.push(phone)
          seenPhones.add(normalized)
        }
      }
      
      // Primary phone is the first one, additional phones stored separately
      const primaryPhone = mergedPhones.length > 0 ? mergedPhones[0] : undefined
      const additionalPhones = mergedPhones.length > 1 ? mergedPhones.slice(1) : undefined
      
      // Filter rejected emails BEFORE contact check
      // Rejected emails are completely filtered out - never shown to users
      let validEmail = contactInfoFromHtml.email || contactInfoFromSnippet.email
      
      // Check if primary email is rejected - filter it out completely
      if (validEmail && isRejectedEmail(validEmail)) {
        console.log(`Found rejected email pattern: ${validEmail} - filtering out completely (not shown to users)`)
        validEmail = undefined
      }
      
      // Check snippet email if it exists and is different
      if (contactInfoFromSnippet.email && 
          contactInfoFromSnippet.email !== contactInfoFromHtml.email && 
          !isRejectedEmail(contactInfoFromSnippet.email)) {
        // If we don't have a valid email yet, use snippet email
        if (!validEmail) {
          validEmail = contactInfoFromSnippet.email
        }
      } else if (contactInfoFromSnippet.email && 
                 contactInfoFromSnippet.email !== contactInfoFromHtml.email && 
                 isRejectedEmail(contactInfoFromSnippet.email)) {
        // Rejected snippet email - filter it out completely
        console.log(`Found rejected email pattern in snippet: ${contactInfoFromSnippet.email} - filtering out completely`)
      }
      
      // Merge contact info: prioritize HTML over snippet (HTML is more reliable)
      const contactInfo = {
        email: validEmail, // Only valid (non-rejected) emails - rejected emails are never shown
        phone: primaryPhone,
        // Store additional phones (if more than one found)
        additionalPhones: additionalPhones,
        // Store snippet email separately if it's different from HTML email (only if valid and not rejected)
        emailFromSnippet: contactInfoFromSnippet.email && 
                         contactInfoFromSnippet.email !== contactInfoFromHtml.email && 
                         contactInfoFromHtml.email && 
                         !isRejectedEmail(contactInfoFromSnippet.email)
                         ? contactInfoFromSnippet.email 
                         : undefined,
        // Store snippet phone separately if it's different from HTML phone (for backward compatibility)
        phoneFromSnippet: contactInfoFromSnippet.phone && 
                         contactInfoFromSnippet.phone !== contactInfoFromHtml.phone && 
                         contactInfoFromHtml.phone && 
                         mergedPhones.length === 1
                         ? contactInfoFromSnippet.phone 
                         : undefined,
      }
      
      // STAGE 3: Contact-based filtering (AFTER filtering rejected emails)
      // Re-check contact info after filtering rejected emails
      if (!contactInfo.phone && !contactInfo.email) {
        console.log(`Skipping lead without contact info (after filtering rejected emails): ${businessName}`)
        addRejectedLead({
          businessName,
          websiteUrl: normalizedUrl,
          rejectionReason: "No contact information (phone or email) found after filtering rejected emails",
          rejectionStage: 'contact_filter',
        })
        continue
      }
      
      const category = criteria.niche || "General"
      if (!category || category === "General" || category.trim() === "") {
        console.log(`Skipping lead without business category: ${businessName}`)
        continue
      }
      
      // STAGE 2.5: Technology detection using pattern matching + Playwright
      let techDetection: Awaited<ReturnType<typeof detectTechnologies>> | null = null
      let detectedPlatform: WebsiteLead["platform"] = "Other"
      let technologies: WebsiteLead["technologies"] | undefined = undefined
      
      if (!htmlFetchFailed && html) {
        try {
          console.log(`[Tech Detection] Starting detection for: ${normalizedUrl}`)
          techDetection = await detectTechnologies(normalizedUrl, html, headers)
          detectedPlatform = techDetection.platform
          technologies = techDetection.technologies
          
          // CMS detection bonus
          if (detectedPlatform !== "Other") {
            scoringBreakdown.cmsDetected = 5
          }
          
          console.log(`[Tech Detection] Detected platform: ${detectedPlatform} (${techDetection.confidence}) via ${techDetection.detectionMethod}`)
        } catch (error) {
          console.error(`[Tech Detection] Error detecting technologies for ${normalizedUrl}:`, error)
          // Fallback to old detection method
          const analysis = await analyzeWebsite(html || "", normalizedUrl, headers, contactInfo, htmlFetchFailed)
          detectedPlatform = analysis.platform
          if (detectedPlatform !== "Other") {
            scoringBreakdown.cmsDetected = 5
          }
        }
      } else {
        // If HTML fetch failed, try Playwright-only detection
        try {
          console.log(`[Tech Detection] HTML fetch failed, trying Playwright-only for: ${normalizedUrl}`)
          techDetection = await detectTechnologies(normalizedUrl)
          detectedPlatform = techDetection.platform
          technologies = techDetection.technologies
          if (detectedPlatform !== "Other") {
            scoringBreakdown.cmsDetected = 5
          }
        } catch (error) {
          console.error(`[Tech Detection] Playwright-only detection failed:`, error)
          // Final fallback to old detection method
          const analysis = await analyzeWebsite(html || "", normalizedUrl, headers, contactInfo, htmlFetchFailed)
          detectedPlatform = analysis.platform
        }
      }
      
      // Analyze website (for quality signals and other analysis)
      const analysis = await analyzeWebsite(html || "", normalizedUrl, headers, contactInfo, htmlFetchFailed)
      
      // STAGE 4: AI-based final evaluation (only if we have HTML)
      let aiVerification = { decision: "PASS" as AIDecision, reason: "Skipped - no HTML or API key", confidence: 0.5 }
      
      if (html && openaiApiKey) {
        console.log(`[AI Verification] Running AI evaluation for: ${normalizedDomain}`)
        console.log(`[AI Verification] OpenAI API Key present: ${!!openaiApiKey}`)
        console.log(`[AI Verification] AI Model: ${aiModel || "auto"}`)
        
        try {
          const pageTitle = extractPageTitle(html)
          const metaDescription = extractMetaDescription(html)
          const textSummary = extractTextSummary(html, 500)
          
          console.log(`[AI Verification] Extracted data - Title: ${pageTitle.substring(0, 50)}..., Summary length: ${textSummary.length}`)
          
          aiVerification = await evaluateLeadWithAI(
            {
              domain: normalizedDomain,
              pageTitle,
              metaDescription,
              homepageTextSummary: textSummary,
            },
            {
              apiKey: openaiApiKey,
              model: aiModel,
            }
          )
          
          console.log(`[AI Verification] Result for ${normalizedDomain}:`, {
            decision: aiVerification.decision,
            confidence: aiVerification.confidence,
            reason: aiVerification.reason.substring(0, 100)
          })
          
          if (aiVerification.decision === "PASS") {
            scoringBreakdown.aiDecision = 15
            console.log(`[AI Verification] Lead PASSED AI check: ${normalizedDomain}`)
          } else {
            console.log(`[AI Verification] Lead REJECTED by AI: ${normalizedDomain} - ${aiVerification.reason}`)
            addRejectedLead({
              businessName,
              websiteUrl: normalizedUrl,
              rejectionReason: aiVerification.reason || 'AI rejected lead - no reason provided',
              rejectionStage: 'ai_filter',
              aiDecision: aiVerification.decision,
              aiReason: aiVerification.reason,
              aiConfidence: aiVerification.confidence,
            })
            continue
          }
        } catch (error) {
          console.error(`[AI Verification] Error during AI evaluation for ${normalizedDomain}:`, error)
          // On error, default to pass but with lower confidence
          aiVerification = { 
            decision: "PASS" as AIDecision, 
            reason: `AI evaluation error: ${error instanceof Error ? error.message : "Unknown error"}`,
            confidence: 0.4 
          }
          scoringBreakdown.aiDecision = 0 // No bonus points if AI fails
        }
      } else {
        console.log(`[AI Verification] Skipped for ${normalizedDomain} - HTML: ${!!html}, API Key: ${!!openaiApiKey}`)
        // No AI bonus if we can't run it
        scoringBreakdown.aiDecision = 0
      }
      
      // Calculate total confidence score
      scoringBreakdown.total = 
        scoringBreakdown.domainTldCheck +
        scoringBreakdown.cleanHomepageUrl +
        scoringBreakdown.htmlFetched +
        scoringBreakdown.commercialCtas +
        scoringBreakdown.businessIdentity +
        scoringBreakdown.cmsDetected +
        scoringBreakdown.performanceOk +
        scoringBreakdown.aiDecision

      // Red flags (agency footer, outdated copyright) — small score penalty, still show lead
      const { flags: redFlags, penalty: redFlagPenalty } = detectWebsiteRedFlags(html)
      if (redFlags.length > 0) {
        scoringBreakdown.total = Math.max(0, scoringBreakdown.total - redFlagPenalty)
      }
      
      // STAGE 5: Score-based filtering (reject if < 50)
      if (scoringBreakdown.total < 50) {
        console.log(`Rejecting low confidence lead (${scoringBreakdown.total}): ${businessName}`)
        addRejectedLead({
          businessName,
          websiteUrl: normalizedUrl,
          rejectionReason: `Low confidence score: ${scoringBreakdown.total}/100`,
          rejectionStage: 'score_filter',
          confidenceScore: scoringBreakdown.total,
          aiDecision: aiVerification.decision,
          aiReason: aiVerification.reason,
          aiConfidence: aiVerification.confidence,
        })
        continue
      }
      
      // Determine confidence tier
      const confidenceTier = getConfidenceTier(scoringBreakdown.total)
      
      // Determine if AI verified (AI passed AND score >= 80)
      const aiVerified = aiVerification.decision === "PASS" && scoringBreakdown.total >= 80
      
      const leadData: WebsiteLead = {
        id: `lead-${Date.now()}-${results.length}`,
        source: "website" as const,
        businessName,
        websiteUrl: normalizedUrl,
        platform: detectedPlatform, // Use tech detector platform
        phone: contactInfo.phone,
        phoneFromSnippet: contactInfo.phoneFromSnippet,
        additionalPhones: contactInfo.additionalPhones,
        email: contactInfo.email, // Only valid emails - rejected emails are never shown
        emailFromSnippet: contactInfo.emailFromSnippet,
        location: criteria.city || "Unknown",
        category,
        notes: "",
        tags: [],
        qualitySignals: analysis.qualitySignals,
        technologies: technologies, // Add detected technologies
        opportunityScore: scoringBreakdown.total, // Use new confidence score
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        // New AI verification fields
        aiVerified,
        aiDecision: aiVerification.decision,
        aiReason: aiVerification.reason,
        aiConfidence: aiVerification.confidence,
        confidenceScore: scoringBreakdown.total,
        confidenceTier,
        scoringBreakdown,
        isRejected: false,
        redFlags: redFlags.length > 0 ? redFlags : undefined,
      }
      
      console.log(`[Lead Created] ${businessName} (${normalizedDomain}):`, {
        score: scoringBreakdown.total,
        aiVerified,
        aiDecision: aiVerification.decision,
        aiConfidence: aiVerification.confidence,
        aiReason: aiVerification.reason?.substring(0, 100)
      })
      
      results.push(leadData)
    } catch (error) {
      console.error(`Error processing website ${item.link}:`, error)
      // Continue with next result
    }
  }

  return { results, hasMore, totalResults, totalResultsProcessed: itemsProcessed }
}

/**
 * Search for websites using Google Custom Search API
 * Keeps searching until we get exactly maxResults good leads (or run out of results)
 * Now includes AI verification and comprehensive confidence scoring
 */
export async function searchWebsitesGoogle(
  criteria: SearchCriteria,
  options: WebsiteSearchOptions
): Promise<{ results: WebsiteLead[]; apiCallsUsed: number; nextStart: number | null }> {
  // Clear rejected leads buffer for new search
  clearRejectedLeadsBuffer()

  const maxResults = criteria.maxResults || 10
  const allResults: WebsiteLead[] = []
  const seenDomains = new Set<string>()
  let start = 1
  let hasMore = true
  const maxApiCalls = options.maxApiCallsPerScan || 10 // Use plan limit or default
  const maxResultsProcessed = Math.max(50, maxApiCalls * 10) // At least 50 results before stopping with no valid leads
  let apiCallCount = 0
  let totalResultsProcessed = 0
  
  console.log(`[Search] Starting search for ${maxResults} leads`)

  while (allResults.length < maxResults && hasMore && start <= 100 && apiCallCount < maxApiCalls && totalResultsProcessed < maxResultsProcessed) {
    apiCallCount++
    console.log(`[Search] Fetching page starting at ${start}, currently have ${allResults.length}/${maxResults} leads, processed ${totalResultsProcessed} results`)
    
    const pageResult = await searchWebsitesGooglePage(criteria, options, start, seenDomains)
    
    // Track total results processed (including filtered ones)
    totalResultsProcessed += pageResult.totalResultsProcessed || 0
    
    // Add results from this page
    allResults.push(...pageResult.results)
    
    // Update pagination state
    hasMore = pageResult.hasMore
    start += 10 // Google API returns 10 results per page
    
    console.log(`[Search] Page complete: got ${pageResult.results.length} leads, total: ${allResults.length}/${maxResults}, processed ${totalResultsProcessed} results`)
    
    // If we got no results from this page, break to avoid infinite loop
    if (pageResult.results.length === 0 && !hasMore) {
      console.log(`[Search] No more results available, stopping search`)
      break
    }
    
    // If we've reached the max, break
    if (allResults.length >= maxResults) {
      console.log(`[Search] Reached target of ${maxResults} leads, stopping search`)
      break
    }
    
    // Stop if we've processed 50 results and still have no leads
    if (totalResultsProcessed >= maxResultsProcessed && allResults.length === 0) {
      console.log(`[Search] Processed ${totalResultsProcessed} results with no valid leads, stopping search`)
      break
    }
  }

  // If no leads found after extensive searching, throw error
  if (allResults.length === 0) {
    const reason = totalResultsProcessed >= maxResultsProcessed 
      ? `processed ${totalResultsProcessed} results`
      : `made ${apiCallCount} API calls`
    throw new NoLeadsFoundError(`No leads found after ${reason}. All results were filtered or rejected. Please adjust your search criteria or navigate to lead navigation.`)
  }

  // Return exactly maxResults (or fewer if we ran out); include nextStart for "load more" (no duplicates)
  const finalResults = allResults.slice(0, maxResults)
  const nextStart = hasMore && start <= 100 ? start : null
  console.log(`[Search] Search complete: returning ${finalResults.length} leads (target was ${maxResults}), used ${apiCallCount} API calls, nextStart: ${nextStart}`)
  
  return { results: finalResults, apiCallsUsed: apiCallCount, nextStart }
}

/**
 * Fetch one page of website results from a given start index (for "load more").
 * Uses 1 API call; returns nextStart so the next load-more continues without duplicates.
 */
export async function searchWebsitesGoogleOnePage(
  criteria: SearchCriteria,
  options: WebsiteSearchOptions,
  start: number
): Promise<{ results: WebsiteLead[]; nextStart: number | null; hasMore: boolean }> {
  clearRejectedLeadsBuffer()
  const pageResult = await searchWebsitesGooglePage(criteria, options, start, new Set())
  const nextStart = pageResult.hasMore && start + 10 <= 100 ? start + 10 : null
  return { results: pageResult.results, nextStart, hasMore: pageResult.hasMore }
}

/**
 * Helper to add a rejected lead to the buffer
 */
function addRejectedLead(params: {
  businessName: string
  websiteUrl: string
  rejectionReason: string
  rejectionStage: RejectedLead['rejectionStage']
  confidenceScore?: number
  aiDecision?: AIDecision
  aiReason?: string
  aiConfidence?: number
}): void {
  rejectedLeadsBuffer.push({
    id: `rejected-${Date.now()}-${rejectedLeadsBuffer.length}`,
    source: 'website',
    businessName: params.businessName,
    websiteUrl: params.websiteUrl,
    rejectionReason: params.rejectionReason,
    rejectionStage: params.rejectionStage,
    confidenceScore: params.confidenceScore,
    aiDecision: params.aiDecision,
    aiReason: params.aiReason,
    aiConfidence: params.aiConfidence,
    createdAt: new Date().toISOString(),
  })
}

/**
 * Check if URL is a clean homepage (no deep paths)
 */
function isCleanHomepageUrl(url: string): boolean {
  try {
    const urlObj = new URL(url)
    const path = urlObj.pathname
    return path === "/" || path === "" || /^\/[a-z]{2}(-[a-z]{2})?\/?$/i.test(path)
  } catch {
    return false
  }
}

/**
 * Get confidence tier from score
 */
function getConfidenceTier(score: number): ConfidenceTier {
  if (score >= 90) return 'high'
  if (score >= 70) return 'medium'
  return 'low'
}

/**
 * Check for commercial CTAs in HTML
 */
function hasCommercialCTAs(html: string): boolean {
  const htmlLower = html.toLowerCase()
  
  const commercialPatterns = [
    "buy now",
    "shop now",
    "add to cart",
    "get started",
    "sign up",
    "subscribe",
    "book now",
    "schedule",
    "free trial",
    "pricing",
    "contact us",
    "request a quote",
    "get a quote",
    "free consultation",
    "learn more",
  ]
  
  return commercialPatterns.some(pattern => htmlLower.includes(pattern))
}

/**
 * Analyze a website to detect platform and quality signals
 */
async function analyzeWebsite(
  html: string, 
  url: string, 
  headers?: Record<string, string>,
  contactInfo?: { phone?: string; email?: string },
  htmlFetchFailed: boolean = false
): Promise<{
  platform: WebsiteLead["platform"]
  qualitySignals: WebsiteLead["qualitySignals"]
  hasContactInfo: boolean
  hasBusinessKeywords: boolean
  hasMapsListing: boolean
  hasSocialPresence: boolean
  isCustomDomain: boolean
  htmlFetchFailed: boolean
}> {
  try {
    // If HTML fetch failed, we can still do basic analysis from URL
    const hasHtml = html && html.length > 0 && !htmlFetchFailed
    
    // Detect platform using comprehensive detector (only if we have HTML)
    const platform = hasHtml ? detectPlatform(html, url, headers) : "Other"
    
    // Analyze quality signals (only if we have HTML)
    const qualitySignals = hasHtml ? {
      hasMetaDescription: /<meta\s+name=["']description["']/i.test(html),
      hasOpenGraph: /<meta\s+property=["']og:/i.test(html),
      mobileFriendly: /<meta\s+name=["']viewport["']/i.test(html),
      loadSpeed: "medium" as const, // Would need actual performance testing
    } : {
      hasMetaDescription: false,
      hasOpenGraph: false,
      mobileFriendly: false,
      loadSpeed: undefined,
    }
    
    // Check for contact info
    const hasContactInfo = !!(contactInfo?.phone || contactInfo?.email)
    
    // Check for business keywords (only if we have HTML)
    let hasBusinessKeywords = false
    if (hasHtml) {
      const businessKeywords = [
        "contact", "about", "services", "products", "pricing", "portfolio",
        "team", "location", "address", "phone", "email", "hours", "open"
      ]
      const htmlLower = html.toLowerCase()
      hasBusinessKeywords = businessKeywords.some(keyword => 
        htmlLower.includes(keyword)
      )
    }
    
    // Check for maps listing (only if we have HTML)
    const hasMapsListing = hasHtml ? (
      /maps\.google|google.*maps|mapbox/i.test(html) || 
      /class=["'][^"']*map/i.test(html)
    ) : false
    
    // Check for social presence (only if we have HTML)
    let hasSocialPresence = false
    if (hasHtml) {
      const socialPatterns = [
        "facebook.com", "instagram.com", "twitter.com", "linkedin.com",
        "youtube.com", "pinterest.com", "tiktok.com"
      ]
      const htmlLower = html.toLowerCase()
      hasSocialPresence = socialPatterns.some(pattern => 
        htmlLower.includes(pattern)
      )
    }
    
    // Check if custom domain (not a subdomain of a platform) - can do from URL
    const urlObj = new URL(url)
    const hostname = urlObj.hostname.toLowerCase()
    const platformDomains = [
      "wordpress.com", "wixsite.com", "webflow.io", "framer.com",
      "squarespace.com", "shopify.com", "bigcommerce.com"
    ]
    const isCustomDomain = !platformDomains.some(domain => hostname.includes(domain)) &&
                          (hostname.split(".").length <= 2 || !hostname.includes("."))

    return { 
      platform, 
      qualitySignals,
      hasContactInfo,
      hasBusinessKeywords,
      hasMapsListing,
      hasSocialPresence,
      isCustomDomain,
      htmlFetchFailed,
    }
  } catch (error) {
    console.error(`Error analyzing website ${url}:`, error)
    // Return defaults
    return {
      platform: "Other",
      qualitySignals: {
        hasMetaDescription: false,
        hasOpenGraph: false,
        mobileFriendly: false,
        loadSpeed: "slow",
      },
      hasContactInfo: false,
      hasBusinessKeywords: false,
      hasMapsListing: false,
      hasSocialPresence: false,
      isCustomDomain: false,
      htmlFetchFailed: htmlFetchFailed || true,
    }
  }
}

import { detectPlatform as detectPlatformService } from "./platform-detector"

/**
 * Detect the platform/CMS used by a website
 */
function detectPlatform(html: string, url: string, headers?: Record<string, string>): WebsiteLead["platform"] {
  const result = detectPlatformService(html, url, headers)
  return result.platform
}

/**
 * Check if a phone number is a placeholder/test number
 * Works internationally - checks for obvious placeholder patterns
 */
function isPlaceholderPhone(phone: string): boolean {
  // Remove all non-digit characters for checking
  const digitsOnly = phone.replace(/\D/g, "")
  
  // Must have at least 7 digits to be a valid phone number (international minimum)
  if (digitsOnly.length < 7) {
    return true
  }
  
  // Check for common placeholder patterns (works for any length)
  const placeholderPatterns = [
    /^9+$/,           // All 9s (9999999999, 999999999, etc.)
    /^0+$/,           // All 0s (0000000000, 000000000, etc.)
    /^1+$/,           // All 1s (1111111111, 111111111, etc.)
    /^2+$/,           // All 2s
    /^3+$/,           // All 3s
    /^4+$/,           // All 4s
    /^5+$/,           // All 5s
    /^6+$/,           // All 6s
    /^7+$/,           // All 7s
    /^8+$/,           // All 8s
    /^1234567890+$/,  // Sequential starting with 1234567890
    /^0123456789+$/,  // Sequential starting with 0123456789
    /^1234567+$/,     // Sequential starting with 1234567
    /^0123456+$/,     // Sequential starting with 0123456
  ]
  
  return placeholderPatterns.some(pattern => pattern.test(digitsOnly))
}

/**
 * Extract contact information from HTML
 * Returns all valid phone numbers found (not just the first one)
 */
function extractContactInfo(html: string): {
  phone?: string
  phones?: string[] // All valid phone numbers found
  email?: string
} {
  try {
    // Extract all email matches (there might be multiple)
    const emailMatches = html.matchAll(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)
    let email: string | undefined = undefined
    
    // Find the first valid (non-placeholder, non-rejected) email
    // Rejected emails are completely filtered out - never shown to users
    for (const match of emailMatches) {
      let candidateEmail = match[0]
      
      // Decode URL-encoded characters (e.g., %20 -> space, %40 -> @)
      try {
        candidateEmail = decodeURIComponent(candidateEmail)
      } catch {
        // If decoding fails, use original
      }
      
      // Filter out filenames that look like emails (e.g., "header-logo@2x.webp")
      // Check if it ends with common image/file extensions
      const filenamePattern = /\.(jpg|jpeg|png|gif|webp|svg|pdf|doc|docx|xls|xlsx|zip|rar|tar|gz|ico|bmp|tiff|eps|ai|psd)$/i
      if (filenamePattern.test(candidateEmail)) {
        continue
      }
      
      // Filter out retina image patterns (e.g., "logo@2x", "image@3x")
      // These are common in web development but not real emails
      if (/@[23]x$/i.test(candidateEmail) || /@[23]x\./i.test(candidateEmail)) {
        continue
      }
      
      // Filter out emails that look like file paths (contain slashes or backslashes)
      if (candidateEmail.includes('/') || candidateEmail.includes('\\')) {
        continue
      }
      
      // Filter out emails that look like CSS/JS asset references (common pattern: name@version.ext)
      // But allow legitimate emails that might have numbers after @ (like user@domain123.com)
      // Only reject if it's clearly a version pattern like @1.0, @2.0, @v1, etc.
      if (/@\d+\.\d+\./i.test(candidateEmail) || /@v\d+/i.test(candidateEmail)) {
        continue
      }
      
      // Skip placeholder emails
      if (isPlaceholderEmail(candidateEmail)) {
        continue
      }
      
      // Skip rejected emails completely - they are never shown to users
      if (isRejectedEmail(candidateEmail)) {
        continue
      }
      
      // Found a valid (non-placeholder, non-rejected) email
      email = candidateEmail
      break
    }
    
    // Extract ALL phone numbers (international-friendly regex)
    // Matches various international formats:
    // - US: (123) 456-7890, 123-456-7890, +1 123 456 7890
    // - UK: +44 20 1234 5678, 020 1234 5678
    // - EU: +33 1 23 45 67 89, +49 30 12345678
    // - International: +[country code] [number with spaces/dashes/parentheses]
    // - Local: Various formats with 7-15 digits
    const phoneRegex = /(?:\+?\d{1,4}[-.\s]?)?\(?\d{1,4}\)?[-.\s]?(?:\d{1,4}[-.\s]?){1,4}\d{1,9}\b/g
    const phoneMatches = Array.from(html.matchAll(phoneRegex))
    
    // Also try to match tel: links which are very reliable
    const telLinkRegex = /tel:([+\d\s\-\(\)]+)/gi
    const telMatches = Array.from(html.matchAll(telLinkRegex))
    
    // Combine both sources
    const allPhoneMatches = [
      ...telMatches.map(m => m[1].trim()),
      ...phoneMatches.map(m => m[0].trim())
    ]
    
    // Filter out placeholder/test numbers and collect all valid phones
    const validPhones: string[] = []
    
    for (const candidatePhone of allPhoneMatches) {
      // Skip if too short or too long (likely not a real phone number)
      const digitsOnly = candidatePhone.replace(/\D/g, "")
      if (digitsOnly.length < 7 || digitsOnly.length > 15) {
        continue
      }
      
      // Skip placeholder numbers
      if (isPlaceholderPhone(candidatePhone)) {
        continue
      }
      
      // Skip duplicates (normalize for comparison)
      const normalized = candidatePhone.replace(/\s+/g, "").toLowerCase()
      if (validPhones.some(p => p.replace(/\s+/g, "").toLowerCase() === normalized)) {
        continue
      }
      
      validPhones.push(candidatePhone)
    }
    
    // Sort phones by priority: tel: links first, then formatted, then plain
    validPhones.sort((a, b) => {
      const aIsTelLink = telMatches.some(m => m[1].trim() === a)
      const bIsTelLink = telMatches.some(m => m[1].trim() === b)
      
      if (aIsTelLink && !bIsTelLink) return -1
      if (!aIsTelLink && bIsTelLink) return 1
      
      // Both are same type, prefer better formatted
      const aHasFormatting = /[+\-\(\)\s]/.test(a)
      const bHasFormatting = /[+\-\(\)\s]/.test(b)
      
      if (aHasFormatting && !bHasFormatting) return -1
      if (!aHasFormatting && bHasFormatting) return 1
      
      return 0
    })
    
    // Primary phone is the first (best) one, all phones stored separately
    const phone = validPhones.length > 0 ? validPhones[0] : undefined
    const phones = validPhones.length > 1 ? validPhones : undefined
    
    return { phone, phones, email }
  } catch (error) {
    console.error(`Error extracting contact info:`, error)
    return {}
  }
}

/**
 * Check for contact signals in HTML
 * Returns true if at least one contact signal is found
 * 
 * Contact signals indicate a real business website:
 * - Direct contact methods (mailto:, tel:)
 * - Business action words (services, pricing, book now, etc.)
 * - Professional terms (consultation, training, program, etc.)
 */
function hasContactSignals(html: string): boolean {
  const htmlLower = html.toLowerCase()
  
  // Remove script and style tags to avoid false positives
  const cleanHtml = htmlLower
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
  
  // Contact signal patterns (must be whole words or in specific contexts)
  const contactSignals = [
    "mailto:",           // Email links
    "tel:",              // Phone links
    /\bservices\b/i,     // Services page/section
    /\bpricing\b/i,       // Pricing page/section
    /\bbook now\b/i,      // Booking CTA
    /\bcontact\b/i,       // Contact page/section
    /\bconsultation\b/i,  // Consultation services
    /\btraining\b/i,      // Training services
    /\bprogram\b/i,       // Programs offered
    /\bpackages\b/i,      // Service packages
    /\bget started\b/i,   // CTA button
    /\bschedule\b/i,      // Scheduling
    /\bappointment\b/i,   // Appointments
    /\bcoach\b/i,         // Coaching services
    /\bagent\b/i,         // Agent services
    /\bstudio\b/i,        // Studio business
    /\bclinic\b/i,        // Clinic business
    /\bteam\b/i,          // Team section
  ]
  
  // Check if any contact signal exists
  return contactSignals.some(signal => {
    if (typeof signal === "string") {
      return cleanHtml.includes(signal)
    } else {
      // Regex pattern
      return signal.test(cleanHtml)
    }
  })
}

/**
 * Check for placeholder/under construction pages
 * Returns true if placeholder detected
 * 
 * This function is designed to be smart - it won't reject legitimate businesses
 * that just have "coming soon" sections or navigation items. It only rejects
 * pages that are truly placeholders (e.g., entire page is "coming soon").
 */
function isPlaceholderPage(html: string): boolean {
  const htmlLower = html.toLowerCase()
  
  // Remove script and style tags
  const cleanHtml = htmlLower
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
  
  // Extract text content (remove HTML tags) to check content length
  const textContent = cleanHtml
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  
  // Check if page has substantial content (at least 200 characters of text)
  // Real business pages usually have more content than placeholders
  const hasSubstantialContent = textContent.length > 200
  
  // Check for business signals - if present, it's likely a real business
  // even if it has "coming soon" somewhere
  const hasBusinessSignals = hasContactSignals(html)
  
  // Strong placeholder indicators - these suggest the ENTIRE page is a placeholder
  const strongPlaceholderPatterns = [
    /<title[^>]*>.*coming soon.*<\/title>/i,  // Title says "coming soon"
    /<title[^>]*>.*under construction.*<\/title>/i,  // Title says "under construction"
    "website coming soon",  // Explicit "website coming soon" text
    "default web site page",  // Default server page
    "index of /",  // Directory listing
  ]
  
  // Check for strong placeholder indicators in title
  const hasStrongPlaceholderIndicator = strongPlaceholderPatterns.some(pattern => {
    if (typeof pattern === "string") {
      return cleanHtml.includes(pattern)
    } else {
      return pattern.test(html)
    }
  })
  
  // If title indicates placeholder, reject regardless of content
  if (hasStrongPlaceholderIndicator) {
    return true
  }
  
  // Weak placeholder indicators - these might appear in navigation or sections
  // Only reject if page has NO substantial content AND NO business signals
  const weakPlaceholderPatterns = [
    "coming soon",
    "under construction",
    "launching soon",
    "stay tuned",
  ]
  
  const hasWeakPlaceholderIndicator = weakPlaceholderPatterns.some(pattern => 
    cleanHtml.includes(pattern)
  )
  
  // Only reject if:
  // 1. Has weak placeholder indicator (like "coming soon" in nav)
  // 2. AND has no substantial content (less than 200 chars)
  // 3. AND has no business signals (no contact info, services, etc.)
  if (hasWeakPlaceholderIndicator && !hasSubstantialContent && !hasBusinessSignals) {
    return true
  }
  
  // If we get here, it's likely a real business page (even if incomplete)
  return false
}

/**
 * Check for parked domain pages
 * Returns true if parked domain detected
 */
function isParkedDomain(html: string): boolean {
  const htmlLower = html.toLowerCase()
  
  // Remove script and style tags
  const cleanHtml = htmlLower
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
  
  const parkedPatterns = [
    "this domain is for sale",
    "buy this domain",
    "parked free",
    "sedo",
    "dan.com",
    "afternic",
    "hugedomains",
    "godaddy cashparking",
    /sedo\.com/i,
    /dan\.com/i,
    /afternic\.com/i,
    /hugedomains\.com/i,
    /godaddy.*parking/i,
  ]
  
  return parkedPatterns.some(pattern => {
    if (typeof pattern === "string") {
      return cleanHtml.includes(pattern)
    } else {
      return pattern.test(html)
    }
  })
}

/**
 * Fetch homepage HTML from a URL
 */
async function fetchHomepageHtml(url: string): Promise<{
  html: string
  headers: Record<string, string>
} | null> {
  try {
    // Normalize URL to homepage (remove path and query)
    const urlObj = new URL(url)
    const homepageUrl = `${urlObj.protocol}//${urlObj.hostname}`
    
    const response = await fetch(homepageUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; SeekterBot/1.0)",
      },
      // Add timeout
      signal: AbortSignal.timeout(10000), // 10 second timeout
    })
    
    if (!response.ok) {
      console.log(`Failed to fetch ${homepageUrl}: ${response.status} ${response.statusText}`)
      return null
    }
    
    const headers: Record<string, string> = {}
    response.headers.forEach((value, key) => {
      headers[key] = value
    })
    
    const html = await response.text()
    
    return { html, headers }
  } catch (error: any) {
    // Handle timeout and other fetch errors gracefully
    if (error.name === "AbortError" || error.name === "TimeoutError") {
      console.log(`Timeout fetching homepage HTML from ${url} (will downgrade score)`)
    } else {
      console.log(`Error fetching homepage HTML from ${url}: ${error.message || error}`)
    }
    return null
  }
}

/**
 * Calculate opportunity score (legacy - kept for compatibility)
 * New scoring is done via ScoringBreakdown in the main search function
 */
function calculateOpportunityScore(analysis: {
  platform: WebsiteLead["platform"]
  qualitySignals: WebsiteLead["qualitySignals"]
  hasContactInfo: boolean
  hasBusinessKeywords: boolean
  hasMapsListing: boolean
  hasSocialPresence: boolean
  isCustomDomain: boolean
  htmlFetchFailed: boolean
}): number {
  let score = 0
  
  // Domain & TLD check (+20)
  if (analysis.isCustomDomain) {
    score += 20
  }
  
  // Clean homepage URL (+10)
  score += 10
  
  // HTML fetched (+10)
  if (!analysis.htmlFetchFailed) {
    score += 10
  }
  
  // Commercial CTAs (+15)
  if (!analysis.htmlFetchFailed && analysis.hasBusinessKeywords) {
    score += 15
  }
  
  // Business identity (+15)
  if (analysis.hasContactInfo) {
    score += 15
  }
  
  // CMS detected (+5)
  if (!analysis.htmlFetchFailed && analysis.platform !== "Other" && analysis.platform !== undefined) {
    score += 5
  }
  
  // Performance OK (+5) - assume OK if HTML fetched
  if (!analysis.htmlFetchFailed) {
    score += 5
  }
  
  // AI decision (+15) - Not applied here, applied in main search
  // score += 15
  
  return Math.max(0, Math.min(100, score))
}

/**
 * Get platform-specific domain for search
 */
function getPlatformDomain(platform: WebsiteLead["platform"]): string {
  const domains: Record<string, string> = {
    Webflow: "webflow.io",
    WordPress: "wordpress.com",
    Wix: "wixsite.com",
    Framer: "framer.com",
  }
  return domains[platform] || ""
}
