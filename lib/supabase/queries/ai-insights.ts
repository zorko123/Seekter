import { supabase } from "../client"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { AiInsight, LeadSource } from "@/lib/seekter/types"

export async function getAiInsights(
  userId: string, 
  filters?: {
    source?: LeadSource
  },
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  let query = db
    .from("ai_insights")
    .select("*, leads:lead_id(business_name)")
    .eq("user_id", userId)
    .order("generated_at", { ascending: false })

  if (filters?.source) {
    query = query.eq("source", filters.source)
  }

  const { data, error } = await query

  if (error) throw error

  return data?.map(transformInsightFromDB) || []
}

export async function createAiInsight(
  userId: string,
  insight: Omit<AiInsight, "id" | "generatedAt">,
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  const { data, error } = await db
    .from("ai_insights")
    .insert({
      user_id: userId,
      lead_id: insight.leadId,
      source: insight.source,
      summary: insight.summary,
      what_to_pitch: insight.whatToPitch,
      urgency_signals: insight.urgencySignals,
      talking_points: insight.talkingPoints,
      opportunity_score: insight.opportunityScore,
    })
    .select("*, leads:lead_id(business_name)")
    .single()

  if (error) throw error
  return transformInsightFromDB(data)
}

export async function deleteAiInsight(
  insightId: string,
  userId: string,
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  const { error } = await db
    .from("ai_insights")
    .delete()
    .eq("id", insightId)
    .eq("user_id", userId)

  if (error) throw error
}

// Clean string - remove JSON artifacts
function cleanString(str: string): string {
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

function transformInsightFromDB(dbInsight: any): AiInsight {
  return {
    id: dbInsight.id,
    leadId: dbInsight.lead_id,
    leadName: dbInsight.leads?.business_name || "Unknown Lead",
    source: dbInsight.source as LeadSource,
    summary: cleanString(dbInsight.summary || ""),
    whatToPitch: cleanString(dbInsight.what_to_pitch || ""),
    urgencySignals: (dbInsight.urgency_signals || []).map((s: string) => cleanString(String(s))).filter(Boolean),
    talkingPoints: (dbInsight.talking_points || []).map((p: string) => cleanString(String(p))).filter(Boolean),
    opportunityScore: dbInsight.opportunity_score,
    generatedAt: dbInsight.generated_at,
  }
}

