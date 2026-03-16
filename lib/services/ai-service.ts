/**
 * AI Service
 * 
 * This service generates AI insights about leads and opportunities.
 * Uses OpenAI GPT models exclusively.
 */

import type { Lead, WebsiteLead, ClientLead, AiInsight, AIModel, AIVerification } from "@/lib/seekter/types"

interface AIServiceOptions {
  apiKey?: string
  model?: AIModel | string
  tone?: string
  focusArea?: string
  serviceExpertise?: string | null // User's service expertise (e.g., "Webflow", "design", "automation")
}

interface LeadEvaluationInput {
  domain: string
  pageTitle: string
  metaDescription: string
  homepageTextSummary: string
}

// Map UI model names to OpenAI API model IDs
// See: https://openai.com/api/pricing/
const MODEL_API_MAP: Record<string, string> = {
  "gpt-5.2-pro": "gpt-4o",        // GPT-5.2 Pro → gpt-4o (most capable)
  "gpt-5.2": "gpt-4o",            // GPT-5.2 → gpt-4o
  "gpt-5.2-mini": "gpt-4o-mini",  // GPT-5.2 Mini → gpt-4o-mini (fast & cheap)
  "gpt-4.1": "gpt-4-turbo",       // GPT-4.1 → gpt-4-turbo
  "gpt-4.1-mini": "gpt-4o-mini",  // GPT-4.1 Mini → gpt-4o-mini
  "auto": "gpt-4o-mini",          // Auto → gpt-4o-mini (balanced cost/performance)
}

/**
 * Generate AI insight - main entry point
 */
export async function generateInsight(
  lead: Lead,
  options: AIServiceOptions
): Promise<Omit<AiInsight, "id" | "generatedAt">> {
  return generateInsightOpenAI(lead, options)
}

/**
 * Evaluate a lead for legitimacy using AI
 * This is the final filter that runs after all rule-based checks pass
 */
export async function evaluateLeadWithAI(
  input: LeadEvaluationInput,
  options: AIServiceOptions
): Promise<AIVerification> {
  const { apiKey, model = "gpt-5.2-pro" } = options
  
  if (!apiKey) {
    // If no API key, return a conservative pass but with lower confidence
    console.log("No OpenAI API key for AI evaluation - defaulting to rule-based pass")
    return {
      decision: "PASS",
      reason: "AI evaluation skipped (no API key) - passed rule-based checks",
      confidence: 5, // 5 out of 10
    }
  }

  const apiModel = MODEL_API_MAP[model] || "gpt-4o"

  const prompt = `You are evaluating a website to determine if it represents a potential client for web design/development services.

The goal is to find businesses or individuals who NEED web services (redesign, maintenance, new features, etc.), NOT to find perfect websites.

ACCEPT if:
- Real business or professional (not government, blog, or pure informational)
- Individual professional/personal website
- Business with outdated or poor website
- Small business or startup
- ANY service business (plumbing, electrical, HVAC, landscaping, painting, home services, contractors, etc.)
- ANY local business (restaurants, salons, gyms, fitness studios, spas, tanning salons, massage therapy, wellness centers, retail stores, professional services, etc.)
- ANY legitimate entity that could benefit from web services

REJECT if:
- Government or public sector websites
- Blogs or personal blogs without business intent
- Social media platforms or UGC sites
- Informational portals or directories
- Non-profit organizations (unless they have clear business operations)
- Parked domains or placeholder pages
- Large popular franchises and national chains (McDonald's, Starbucks, Walmart, Target, Home Depot, Lowe's, Best Buy, CVS, Walgreens, Subway, Pizza Hut, Domino's, KFC, Taco Bell, Burger King, Dunkin', 7-Eleven, Planet Fitness, Anytime Fitness, Gold's Gym, LA Fitness, 24 Hour Fitness, etc.)
- International or national brand websites (even if locally owned, reject if it's a well-known franchise/chain website)

Evaluate confidence (0-10) based on website quality (this will be inverted - higher quality = lower final confidence):
- 9-10: Perfect, modern website - LOW potential client (they don't need help) - Return 9-10
- 7-8: Good quality website - MEDIUM potential (might need maintenance) - Return 7-8
- 5-6: Average or outdated website - HIGH potential (needs redesign) - Return 5-6
- 3-4: Poor quality or basic website - VERY HIGH potential (definitely needs help) - Return 3-4
- 1-2: Very poor or broken website - VERY HIGH potential (urgent need) - Return 1-2
- 0: Clearly not a potential client (government, blog, etc.) - REJECT

IMPORTANT: Return confidence based on website QUALITY (9-10 for perfect, 3-4 for poor). The system will invert this so that poor websites (high potential) get HIGH final confidence, and perfect websites (low potential) get LOW final confidence.

CRITICAL: In the "reason" field, ONLY describe what the website IS - what type of business/service it is, what they offer. DO NOT mention:
- Website quality, design, or condition (e.g., "basic layout", "modern design", "outdated", "has a basic design", "could benefit from")
- What improvements could be made
- What services we can offer them
- "could benefit from", "may need", "needs help", "needs improvements", "has a basic layout"
- Any assessment of the website's appearance, design, layout, or functionality
- ANYTHING about the website's design, quality, or condition

ONLY describe the business and what they offer. Keep it factual and neutral. Stop after describing the business and services - do NOT add any second sentence about the website's design or condition.

Examples of GOOD reasons:
- "Pizzeria restaurant with online menu and location information"
- "Nail salon offering nail art, skin care, and lash extension services"
- "Local fitness studio with class schedules and contact details"
- "Day spa offering massage therapy, facials, and body treatments"
- "Tanning salon providing tanning beds and spray tan services"
- "E-commerce store selling clothing and accessories"
- "Professional photography portfolio website"
- "Plumbing and HVAC service provider offering residential and commercial services"
- "Home service contractor specializing in repairs and maintenance"
- "Local electrician providing electrical installation and repair services"

Examples of BAD reasons (DO NOT USE):
- "Nail salon... The website has a basic layout and could benefit from a more modern design"
- "Pizzeria that may need web services"
- "Business that could benefit from redesign"
- "Website that needs improvements"
- "Beauty studio... The website has a basic design"

Examples of websites you MUST REJECT:
- "mcdonalds.com" → REJECT (large franchise)
- "starbucks.com" → REJECT (national chain)
- "walmart.com" → REJECT (national chain)
- "homedepot.com" → REJECT (national chain)
- "subway.com" → REJECT (large franchise)
- "cv.com" or "cvs.com" → REJECT (national chain)
- "dunkindonuts.com" → REJECT (large franchise)

Return ONLY a JSON response.

Input:
- Domain: ${input.domain}
- Page title: ${input.pageTitle}
- Meta description: ${input.metaDescription}
- Homepage text summary: ${input.homepageTextSummary}

Respond with ONLY this JSON structure (no other text):
{
  "decision": "PASS" or "REJECT",
  "reason": "Describe ONLY what the website IS - business type, what they offer, website condition. Do NOT mention services we can offer.",
  "confidence": number between 0 and 10 (can be decimal like 7.5)
}`

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: apiModel,
        messages: [
          {
            role: "system",
            content: "You are an expert at identifying potential clients for web design and development services. Your goal is to find businesses or individuals who NEED web services (redesign, maintenance, new features, etc.), not perfect websites. You respond ONLY with valid JSON.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.3, // Lower temperature for more consistent evaluation
        max_tokens: 200,
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      console.error(`AI evaluation API error: ${error.error?.message || response.statusText}`)
      // On API error, default to pass with lower confidence
      return {
        decision: "PASS",
        reason: "AI evaluation failed - defaulting to pass based on rule checks",
        confidence: 5, // 5 out of 10
      }
    }

    const data = await response.json()
    const aiResponse = data.choices[0]?.message?.content

    if (!aiResponse) {
      return {
        decision: "PASS",
        reason: "No AI response - defaulting to pass based on rule checks",
        confidence: 5, // 5 out of 10
      }
    }

    // Parse JSON response
    try {
      // Clean up response if it has markdown code blocks
      let cleanResponse = aiResponse.trim()
      if (cleanResponse.startsWith("```json")) {
        cleanResponse = cleanResponse.slice(7)
      }
      if (cleanResponse.startsWith("```")) {
        cleanResponse = cleanResponse.slice(3)
      }
      if (cleanResponse.endsWith("```")) {
        cleanResponse = cleanResponse.slice(0, -3)
      }
      cleanResponse = cleanResponse.trim()

      const parsed = JSON.parse(cleanResponse)
      // Parse confidence - can be integer (0-10) or decimal (0.0-10.0)
      let confidence = 5 // Default
      if (typeof parsed.confidence === "number") {
        confidence = Math.max(0, Math.min(10, parsed.confidence))
      } else if (typeof parsed.confidence === "string") {
        const parsedNum = parseFloat(parsed.confidence)
        if (!isNaN(parsedNum)) {
          confidence = Math.max(0, Math.min(10, parsedNum))
        }
      }
      
      // Swap confidence logic: invert the confidence scale
      // Old: 1-4 = high potential (low confidence), 7-10 = low potential (high confidence)
      // New: 1-4 = high potential (high confidence), 7-10 = low potential (low confidence)
      // Formula: new_confidence = 10 - old_confidence (but keep 0 as 0)
      let swappedConfidence = confidence
      if (confidence > 0) {
        swappedConfidence = 10 - confidence
      }
      
      return {
        decision: parsed.decision === "REJECT" ? "REJECT" : "PASS",
        reason: parsed.reason || "No reason provided",
        confidence: swappedConfidence,
      }
    } catch (parseError) {
      console.error("Failed to parse AI evaluation response:", aiResponse)
      // If we can detect REJECT in the response text, treat as reject
      if (aiResponse.toLowerCase().includes('"reject"') || aiResponse.toLowerCase().includes('decision": "reject')) {
        return {
          decision: "REJECT",
          reason: "AI indicated rejection but response parsing failed",
          confidence: 6, // 6 out of 10
        }
      }
      return {
        decision: "PASS",
        reason: "AI response parsing failed - defaulting to pass",
        confidence: 4, // 4 out of 10
      }
    }
  } catch (error: any) {
    console.error("AI evaluation error:", error.message || error)
    return {
      decision: "PASS",
      reason: "AI evaluation error - defaulting to pass based on rule checks",
      confidence: 4, // 4 out of 10
    }
  }
}

/**
 * Extract a text summary from HTML for AI evaluation
 */
export function extractTextSummary(html: string, maxLength: number = 500): string {
  if (!html) return ""
  
  // Remove scripts, styles, and HTML tags
  let text = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  
  // Truncate to max length
  if (text.length > maxLength) {
    text = text.substring(0, maxLength) + "..."
  }
  
  return text
}

/**
 * Extract page title from HTML
 */
export function extractPageTitle(html: string): string {
  if (!html) return "Unknown"
  const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i)
  return titleMatch?.[1]?.trim() || "Unknown"
}

/**
 * Extract meta description from HTML
 */
export function extractMetaDescription(html: string): string {
  if (!html) return ""
  const metaMatch = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i)
    || html.match(/<meta\s+content=["']([^"']*)["']\s+name=["']description["']/i)
  return metaMatch?.[1]?.trim() || ""
}

/**
 * Client lead evaluation input (for Google Maps places without websites)
 */
interface ClientLeadEvaluationInput {
  businessName: string
  category: string
  address: string
  phone?: string
  email?: string
  reviewsCount?: number
  rating?: number
  onlinePresence?: string[]
  description?: string // Google Maps description/overview
}

/**
 * Evaluate a client lead (from Google Maps) for legitimacy using AI
 * This evaluates businesses without websites based on their Google Maps data
 */
export async function evaluateClientLeadWithAI(
  input: ClientLeadEvaluationInput,
  options: AIServiceOptions
): Promise<AIVerification> {
  const { apiKey, model = "gpt-5.2-pro" } = options
  
  if (!apiKey) {
    console.log("No OpenAI API key for AI evaluation - defaulting to rule-based pass")
    return {
      decision: "PASS",
      reason: "AI evaluation skipped (no API key) - passed rule-based checks",
      confidence: 5, // 5 out of 10
    }
  }

  const apiModel = MODEL_API_MAP[model] || "gpt-4o"

  const prompt = `You are evaluating a local business (from Google Maps) to determine if it represents a potential client for web design/development services.

The goal is to find businesses or individuals who NEED web services (website creation, redesign, maintenance, etc.), NOT to find businesses that already have perfect websites.

CRITICAL DEFAULT: Unless the business is clearly government, school, church, or non-profit, you MUST ACCEPT it. When in doubt, ACCEPT.

ACCEPT (decision: "PASS") - These are ALL GOOD LEADS:
- ANY cleaning service (residential, commercial, janitorial, etc.)
- ANY home care service (elderly care, home health aides, etc.)
- ANY home maintenance or repair service
- ANY service business (plumbing, electrical, HVAC, landscaping, painting, etc.)
- ANY retail store, restaurant, cafe, salon, gym, fitness studio, spa, tanning salon, massage therapy, wellness center
- ANY professional service (lawyers, accountants, consultants, real estate agents)
- ANY small to medium business
- ANY local business
- ANY individual professional or service provider
- ANY legitimate business that could benefit from web services

REJECT (decision: "REJECT") - ONLY these specific cases:
- Government or public sector entities (must have .gov domain or be clearly government)
- Schools or educational institutions (must be actual schools, not tutoring services)
- Churches or religious organizations (must be actual places of worship)
- Non-profit organizations (must be clearly non-profit, not commercial businesses)
- Large public hospitals (private practices, home care services, small clinics are ACCEPTED)
- Public libraries or museums
- Directory or booking platform listings
- Large popular franchises and national chains: McDonald's, Starbucks, Walmart, Target, Home Depot, Lowe's, Best Buy, CVS, Walgreens, Subway, Pizza Hut, Domino's, KFC, Taco Bell, Burger King, Dunkin', 7-Eleven.
- For GYMS/FITNESS only: reject ONLY if the business name is clearly one of these exact national chains: Planet Fitness, Anytime Fitness, Gold's Gym, LA Fitness, 24 Hour Fitness, Crunch Fitness (as the brand name), Life Time. Do NOT reject gyms with different names (e.g. "GYM NYC", "The Strength Club", "Chelsea Piers Fitness", "TMPL", "Solace", "Speakeasy of Strength", or any local/boutique gym name). When in doubt about a gym, ACCEPT.
- International or national brand locations (even if locally owned, reject if it's a well-known franchise/chain — but for gyms use the rule above)

EXAMPLES OF BUSINESSES YOU MUST ACCEPT:
- "Cleaning service providing residential and commercial cleaning solutions" → ACCEPT (confidence: 5-7)
- "Home care service provider offering in-home care" → ACCEPT (confidence: 5-7)
- "Home service provider specializing in property maintenance" → ACCEPT (confidence: 5-7)
- "Plumbing and HVAC service provider" → ACCEPT (confidence: 5-7)
- "Local restaurant" → ACCEPT (confidence: 6-8)
- "Fitness studio" → ACCEPT (confidence: 6-8)
- "GYM NYC", "The Strength Club NYC", "Chelsea Piers Fitness", "TMPL Fitness", "Solace New York", "Speakeasy of Strength" → ALL ACCEPT (these are local/boutique gyms, not the national chains listed in REJECT)

EXAMPLES OF BUSINESSES YOU MUST REJECT:
- "Boston Public Library" → REJECT (confidence: 0)
- "Harvard University" → REJECT (confidence: 0)
- "St. Mary's Church" → REJECT (confidence: 0)
- "City Hall" → REJECT (confidence: 0)
- "McDonald's" → REJECT (large franchise)
- "Starbucks" → REJECT (national chain)
- "Walmart" → REJECT (national chain)
- "Home Depot" → REJECT (national chain)
- "CVS Pharmacy" → REJECT (national chain)
- "Subway" → REJECT (large franchise)
- "Dunkin'" → REJECT (large franchise)

Evaluate confidence (0-10) based on:
- 9-10: Established business with good online presence - MEDIUM potential (HIGH confidence this is weak lead)
- 7-8: Established business - MEDIUM potential (MEDIUM-HIGH confidence this is weak lead)
- 5-6: Small business without website - HIGH potential (MEDIUM confidence this is good lead)
- 3-4: Local business with minimal online presence - VERY HIGH potential (HIGH confidence this is good lead)
- 1-2: Very small business or startup - VERY HIGH potential (VERY HIGH confidence this is good lead)
- 0: Clearly not a potential client (government, school, etc.) - REJECT

NOTE: Only use confidence 0 if the business is clearly government, school, church, or non-profit. All legitimate businesses should have confidence 1-10 and decision "PASS".

IMPORTANT: Higher confidence (7-10) means we're confident in the assessment. For good potential leads (3-6), confidence should be HIGH (7-10). For weak potential leads (7-10), confidence should be HIGH (7-10) that they're weak.

CRITICAL: In the "reason" field, ONLY describe what the business IS - what type of business/service it is, what they offer. DO NOT mention:
- Website needs or requirements
- What services we can offer them
- "could benefit from", "may need", "needs help"
- Any assessment of their online presence or website needs

ONLY describe the business and what they offer. Keep it factual and neutral.

Examples of GOOD reasons:
- "Local pizzeria restaurant offering dine-in and delivery services"
- "Nail salon providing nail art, skin care, and lash extension services"
- "Fitness studio with personal training and group classes"
- "Day spa offering massage therapy, facials, and body treatments"
- "Tanning salon providing tanning beds and spray tan services"
- "Real estate agent specializing in residential properties"
- "Plumbing and HVAC service provider"

Examples of BAD reasons (DO NOT USE):
- "Pizzeria that could benefit from a website"
- "Business that may need web services"
- "Local business without online presence"

Return ONLY a JSON response.

Input:
- Business name: ${input.businessName}
- Category: ${input.category}
- Address: ${input.address}
- Phone: ${input.phone || "Not provided"}
- Email: ${input.email || "Not provided"}
- Reviews: ${input.reviewsCount || 0}
- Rating: ${input.rating || "N/A"}
- Online presence: ${input.onlinePresence?.join(", ") || "None"}
- Description: ${input.description || "Not provided"}

Respond with ONLY this JSON structure (no other text):
{
  "decision": "PASS" or "REJECT",
  "reason": "Describe ONLY what the business IS - business type, what they offer. Do NOT mention services we can offer.",
  "confidence": number between 0 and 10 (can be decimal like 7.5)
}`

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: apiModel,
        messages: [
          {
            role: "system",
            content: "You are an expert at identifying potential clients for web design and development services. Your goal is to find businesses or individuals who NEED web services, not businesses that already have perfect websites. You respond ONLY with valid JSON.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.3,
        max_tokens: 200,
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      console.error(`AI evaluation API error: ${error.error?.message || response.statusText}`)
      return {
        decision: "PASS",
        reason: "AI evaluation failed - defaulting to pass based on rule checks",
        confidence: 5,
      }
    }

    const data = await response.json()
    const aiResponse = data.choices[0]?.message?.content

    if (!aiResponse) {
      return {
        decision: "PASS",
        reason: "AI evaluation returned no response - defaulting to pass",
        confidence: 5,
      }
    }

    // Parse JSON response
    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        throw new Error("No JSON found in response")
      }
      
      const parsed = JSON.parse(jsonMatch[0])
      
      // Parse confidence
      let confidence = Math.max(0, Math.min(10, Number(parsed.confidence) || 5))
      
      // Swap confidence logic: invert the confidence scale
      // Old: 1-4 = high potential (low confidence), 7-10 = low potential (high confidence)
      // New: 1-4 = high potential (high confidence), 7-10 = low potential (low confidence)
      // Formula: new_confidence = 10 - old_confidence (but keep 0 as 0)
      let swappedConfidence = confidence
      if (confidence > 0) {
        swappedConfidence = 10 - confidence
      }
      
      return {
        decision: parsed.decision === "REJECT" ? "REJECT" : "PASS",
        reason: parsed.reason || "No reason provided",
        confidence: swappedConfidence,
      }
    } catch (parseError) {
      console.error("Failed to parse AI response:", parseError)
      return {
        decision: "PASS",
        reason: "AI evaluation parse error - defaulting to pass",
        confidence: 5,
      }
    }
  } catch (error) {
    console.error("AI evaluation error:", error)
    return {
      decision: "PASS",
      reason: "AI evaluation error - defaulting to pass",
      confidence: 5,
    }
  }
}

/**
 * Generate AI insight using OpenAI
 */
export async function generateInsightOpenAI(
  lead: Lead,
  options: AIServiceOptions
): Promise<Omit<AiInsight, "id" | "generatedAt">> {
  const { apiKey, model = "gpt-5.2-pro" } = options
  
  if (!apiKey) {
    throw new Error("OpenAI API key is required")
  }

  // Build the prompt with tone, focus area, and service expertise
  const prompt = buildPrompt(lead, options.tone, options.focusArea, options.serviceExpertise)

  // Get the actual API model ID
  const apiModel = MODEL_API_MAP[model] || "gpt-4o"

  // Call OpenAI API
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: apiModel,
      messages: [
        {
          role: "system",
          content: "You are an expert sales consultant helping identify opportunities for web design and development services. Analyze the provided business information and generate actionable insights.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 1000,
    }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(`OpenAI API error: ${error.error?.message || response.statusText}`)
  }

  const data = await response.json()
  const aiResponse = data.choices[0]?.message?.content

  if (!aiResponse) {
    throw new Error("No response from OpenAI")
  }

  // Parse the AI response (it should be JSON)
  try {
    // Clean up response if it has markdown code blocks
    let cleanResponse = aiResponse.trim()
    if (cleanResponse.startsWith("```json")) {
      cleanResponse = cleanResponse.slice(7)
    }
    if (cleanResponse.startsWith("```")) {
      cleanResponse = cleanResponse.slice(3)
    }
    if (cleanResponse.endsWith("```")) {
      cleanResponse = cleanResponse.slice(0, -3)
    }
    cleanResponse = cleanResponse.trim()

    const parsed = JSON.parse(cleanResponse)
    
    // Clean strings to remove any JSON artifacts - apply multiple times
    const cleanString = (str: string | undefined): string => {
      if (!str) return ""
      let cleaned = String(str).trim()
      
      // Apply cleaning multiple times to catch nested issues
      for (let i = 0; i < 5; i++) {
        const before = cleaned
        
        // Remove leading ": " if present (can be multiple)
        while (cleaned.startsWith(": ")) {
          cleaned = cleaned.slice(2).trim()
        }
        
        // Remove leading quotes (single or double) - even without trailing quotes
        while (cleaned.startsWith('"') || cleaned.startsWith("'")) {
          cleaned = cleaned.slice(1).trim()
        }
        
        // Remove trailing quotes (single or double) - even without leading quotes
        while (cleaned.endsWith('"') || cleaned.endsWith("'")) {
          cleaned = cleaned.slice(0, -1).trim()
        }
        
        // Remove trailing comma if present
        while (cleaned.endsWith(",")) {
          cleaned = cleaned.slice(0, -1).trim()
        }
        
        // Remove JSON array artifacts
        cleaned = cleaned.replace(/^Signals":\s*\[?\s*/i, "")
        cleaned = cleaned.replace(/^Points":\s*\[?\s*/i, "")
        cleaned = cleaned.replace(/\s*\]\s*,?\s*$/g, "")
        
        // If no changes, break early
        if (cleaned === before) break
      }
      
      return cleaned.trim()
    }

    const cleanArray = (arr: any[] | undefined): string[] => {
      if (!Array.isArray(arr)) return []
      return arr
        .map(item => cleanString(String(item)))
        .filter(Boolean)
    }
    
    // Use the actual lead's opportunity score, not what the AI generated
    const actualOpportunityScore = lead.opportunityScore || lead.confidenceScore || calculateOpportunityScore(lead)
    
    return {
      leadId: lead.id,
      leadName: lead.businessName,
      source: lead.source,
      summary: cleanString(parsed.summary) || "No summary provided",
      whatToPitch: cleanString(parsed.whatToPitch) || "No pitch suggestion",
      urgencySignals: cleanArray(parsed.urgencySignals),
      talkingPoints: cleanArray(parsed.talkingPoints),
      opportunityScore: actualOpportunityScore, // Always use the actual lead's score
    }
  } catch (error) {
    // If parsing fails, try to extract information from text
    return parseTextResponse(aiResponse, lead)
  }
}

/**
 * Build the prompt for AI
 */
function buildPrompt(lead: Lead, tone: string = "professional", focusArea: string = "all", serviceExpertise?: string | null): string {
  const toneInstruction = tone === "professional" 
    ? "Use a professional and business-focused tone."
    : tone === "friendly"
    ? "Use a friendly and approachable tone."
    : tone === "casual"
    ? "Use a casual and conversational tone."
    : "Use a formal and structured tone."

  const focusInstruction = focusArea === "all"
    ? ""
    : `Focus specifically on ${focusArea} improvements and opportunities.`

  // Build expertise instruction - only add if expertise is provided
  let expertiseInstruction = ""
  if (serviceExpertise && serviceExpertise.trim()) {
    const expertise = serviceExpertise.trim()
    if (lead.source === "website") {
      expertiseInstruction = `\n\nIMPORTANT - Service Expertise: You are a ${expertise} specialist. Tailor all insights, pitches, and talking points to focus on what you can offer as a ${expertise} professional. When suggesting improvements or services, emphasize ${expertise}-specific solutions and opportunities.`
    } else {
      // For client leads (no website), focus on creating/improving their online presence with this expertise
      expertiseInstruction = `\n\nIMPORTANT - Service Expertise: You are a ${expertise} specialist. Since this business has no website, focus on how you can help them create or improve their online presence using ${expertise}. Tailor all insights, pitches, and talking points to emphasize ${expertise}-specific solutions for building their web presence.`
    }
  }
  if (lead.source === "website") {
    const websiteLead = lead as WebsiteLead
    
    // Build technologies list
    const technologiesList: string[] = []
    if (websiteLead.technologies) {
      if (websiteLead.technologies.cms?.length) {
        technologiesList.push(`CMS: ${websiteLead.technologies.cms.map(t => t.name).join(", ")}`)
      }
      if (websiteLead.technologies.hosting?.length) {
        technologiesList.push(`Hosting: ${websiteLead.technologies.hosting.map(t => t.name).join(", ")}`)
      }
      if (websiteLead.technologies.analytics?.length) {
        technologiesList.push(`Analytics: ${websiteLead.technologies.analytics.map(t => t.name).join(", ")}`)
      }
      if (websiteLead.technologies.marketing?.length) {
        technologiesList.push(`Marketing: ${websiteLead.technologies.marketing.map(t => t.name).join(", ")}`)
      }
      if (websiteLead.technologies.ecommerce?.length) {
        technologiesList.push(`E-commerce: ${websiteLead.technologies.ecommerce.map(t => t.name).join(", ")}`)
      }
      if (websiteLead.technologies.crm?.length) {
        technologiesList.push(`CRM: ${websiteLead.technologies.crm.map(t => t.name).join(", ")}`)
      }
      if (websiteLead.technologies.emailMarketing?.length) {
        technologiesList.push(`Email Marketing: ${websiteLead.technologies.emailMarketing.map(t => t.name).join(", ")}`)
      }
    }
    
    // Build scoring breakdown
    const scoringInfo = websiteLead.scoringBreakdown && "domainTldCheck" in websiteLead.scoringBreakdown
      ? `Scoring Breakdown:
- Domain/TLD Check: ${websiteLead.scoringBreakdown.domainTldCheck}/20
- Clean Homepage URL: ${websiteLead.scoringBreakdown.cleanHomepageUrl}/10
- HTML Fetched: ${websiteLead.scoringBreakdown.htmlFetched}/10
- Commercial CTAs: ${websiteLead.scoringBreakdown.commercialCtas}/15
- Business Identity: ${websiteLead.scoringBreakdown.businessIdentity}/15
- CMS Detected: ${websiteLead.scoringBreakdown.cmsDetected}/5
- Performance: ${websiteLead.scoringBreakdown.performanceOk}/5
- AI Decision: ${websiteLead.scoringBreakdown.aiDecision}/15
- Total Score: ${websiteLead.scoringBreakdown.total}/100`
      : ""
    
    const actualOpportunityScore = websiteLead.opportunityScore || websiteLead.confidenceScore || calculateOpportunityScore(websiteLead)
    
    return `Analyze this business website opportunity:

Business: ${websiteLead.businessName}
Website: ${websiteLead.websiteUrl}
Platform: ${websiteLead.platform}
Category: ${websiteLead.category}
Location: ${websiteLead.location}
${websiteLead.email ? `Email: ${websiteLead.email}` : ""}
${websiteLead.phone ? `Phone: ${websiteLead.phone}` : ""}

Quality Signals:
- Has Meta Description: ${websiteLead.qualitySignals?.hasMetaDescription ? "Yes" : "No"}
- Has Open Graph: ${websiteLead.qualitySignals?.hasOpenGraph ? "Yes" : "No"}
- Mobile Friendly: ${websiteLead.qualitySignals?.mobileFriendly ? "Yes" : "No"}
- Load Speed: ${websiteLead.qualitySignals?.loadSpeed || "Unknown"}

${technologiesList.length > 0 ? `Technologies Detected:\n${technologiesList.join("\n")}\n` : ""}
${scoringInfo ? `${scoringInfo}\n` : ""}
Opportunity Score: ${actualOpportunityScore}
${websiteLead.aiReason ? `AI Verification Reason: ${websiteLead.aiReason}` : ""}
${websiteLead.aiDecision ? `AI Decision: ${websiteLead.aiDecision} (Confidence: ${websiteLead.aiConfidence || "N/A"})` : ""}

${toneInstruction}
${focusInstruction}${expertiseInstruction}

CRITICAL: The Opportunity Score above (${actualOpportunityScore}) is the ACTUAL score for this lead. You MUST use this exact score (${actualOpportunityScore}) in:
1. Your summary text when mentioning the score
2. The "opportunityScore" field in your JSON response

Do NOT make up a different score. Always reference the provided score of ${actualOpportunityScore}.

Generate a JSON response with:
{
  "summary": "Brief summary of the opportunity (2-3 sentences). When mentioning the score, use the exact score: ${actualOpportunityScore}",
  "whatToPitch": "What services to pitch (1-2 sentences)",
  "urgencySignals": ["signal1", "signal2", "signal3"],
  "talkingPoints": ["point1", "point2", "point3"],
  "opportunityScore": ${actualOpportunityScore}
}`
  } else {
    const clientLead = lead as ClientLead
    
    // Build scoring breakdown
    const scoringInfo = clientLead.scoringBreakdown && "baseScore" in clientLead.scoringBreakdown
      ? `Scoring Breakdown:
- Base Score: ${clientLead.scoringBreakdown.baseScore}/50
- Reviews Bonus: ${clientLead.scoringBreakdown.reviewsBonus}/15
- Rating Bonus: ${clientLead.scoringBreakdown.ratingBonus}/10
- Contact Bonus: ${clientLead.scoringBreakdown.contactBonus}/15
- Online Presence Bonus: ${clientLead.scoringBreakdown.onlinePresenceBonus}/10
- AI Decision: ${clientLead.scoringBreakdown.aiDecision}/15
- Total Score: ${clientLead.scoringBreakdown.total}/100`
      : ""
    
    const onlinePresenceInfo = clientLead.onlinePresence?.details?.length
      ? `Online Presence: ${clientLead.onlinePresence.details.join(", ")}`
      : clientLead.onlinePresence?.hasPresence
      ? "Has online presence (details not specified)"
      : "No significant online presence"
    
    const actualOpportunityScore = clientLead.opportunityScore || clientLead.confidenceScore || calculateOpportunityScore(clientLead)
    
    return `Analyze this local business opportunity (Find Clients):

Business: ${clientLead.businessName}
Category: ${clientLead.category}
Location: ${clientLead.location}
Address: ${clientLead.address}
${clientLead.phone ? `Phone: ${clientLead.phone}` : ""}
${clientLead.email ? `Email: ${clientLead.email}` : ""}
Reviews: ${clientLead.reviewsCount || 0}
Rating: ${clientLead.rating || "N/A"}
${clientLead.website ? `Website: ${clientLead.website}` : "No website"}
${onlinePresenceInfo}
${scoringInfo ? `\n${scoringInfo}` : ""}
Opportunity Score: ${actualOpportunityScore}
${clientLead.aiReason ? `AI Verification Reason: ${clientLead.aiReason}` : ""}
${clientLead.aiDecision ? `AI Decision: ${clientLead.aiDecision} (Confidence: ${clientLead.aiConfidence || "N/A"})` : ""}

${toneInstruction}
${focusInstruction}${expertiseInstruction}

CRITICAL: The Opportunity Score above (${actualOpportunityScore}) is the ACTUAL score for this lead. You MUST use this exact score (${actualOpportunityScore}) in:
1. Your summary text when mentioning the score
2. The "opportunityScore" field in your JSON response

Do NOT make up a different score. Always reference the provided score of ${actualOpportunityScore}.

Generate a JSON response with:
{
  "summary": "Brief summary of the opportunity (2-3 sentences). When mentioning the score, use the exact score: ${actualOpportunityScore}",
  "whatToPitch": "What services to pitch (1-2 sentences)",
  "urgencySignals": ["signal1", "signal2", "signal3"],
  "talkingPoints": ["point1", "point2", "point3"],
  "opportunityScore": ${actualOpportunityScore}
}`
  }
}

/**
 * Parse text response if JSON parsing fails
 */
function parseTextResponse(
  text: string,
  lead: Lead
): Omit<AiInsight, "id" | "generatedAt"> {
  // Try to extract information from text response
  const summaryMatch = text.match(/summary[:\-]?\s*(.+?)(?:\n|$)/i)
  const pitchMatch = text.match(/pitch[:\-]?\s*(.+?)(?:\n|$)/i)
  
  return {
    leadId: lead.id,
    leadName: lead.businessName,
    source: lead.source,
    summary: summaryMatch?.[1]?.trim() || "AI-generated insight",
    whatToPitch: pitchMatch?.[1]?.trim() || "Website design and development services",
    urgencySignals: extractListItems(text, "urgency"),
    talkingPoints: extractListItems(text, "talking"),
    opportunityScore: calculateOpportunityScore(lead),
  }
}

/**
 * Extract list items from text
 */
function extractListItems(text: string, keyword: string): string[] {
  const regex = new RegExp(`${keyword}[:\-]?\\s*\\n?([\\s\\S]*?)(?:\\n\\n|$)`, "i")
  const match = text.match(regex)
  if (!match) return []
  
  const listText = match[1]
  const items = listText
    .split(/\n/)
    .map((item) => item.replace(/^[-*•]\s*/, "").trim())
    .filter(Boolean)
  
  return items.slice(0, 5) // Max 5 items
}

/**
 * Calculate opportunity score (fallback)
 */
function calculateOpportunityScore(lead: Lead): number {
  if (lead.source === "website") {
    let score = 50
    if (!lead.qualitySignals?.hasMetaDescription) score += 10
    if (!lead.qualitySignals?.hasOpenGraph) score += 5
    if (!lead.qualitySignals?.mobileFriendly) score += 15
    if (lead.qualitySignals?.loadSpeed === "slow") score += 10
    return Math.min(100, score)
  } else {
    let score = 60
    if (lead.reviewsCount && lead.reviewsCount > 50) score += 15
    if (lead.rating && lead.rating > 4.5) score += 10
    return Math.min(100, score)
  }
}

