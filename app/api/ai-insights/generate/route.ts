import { NextRequest, NextResponse } from "next/server"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import { getLeadById } from "@/lib/supabase/queries/leads"
import { createAiInsight } from "@/lib/supabase/queries/ai-insights"
import { getUserSettings } from "@/lib/supabase/queries/settings"
import { generateInsight, generateInsightMock } from "@/lib/services/ai-service"
import type { AiInsight, Lead } from "@/lib/seekter/types"

async function generateInsightForLead(lead: Lead, userId: string, supabase: any): Promise<Omit<AiInsight, "id" | "generatedAt">> {
  // Get user settings for AI preferences
  const settings = await getUserSettings(userId, supabase)
  
  // Get model from settings
  const model = settings.aiModel || "auto"

  // Get OpenAI API key
  const apiKey = process.env.OPENAI_API_KEY

  // Use real AI if key is available, otherwise use mock
  if (apiKey) {
    try {
      return await generateInsight(lead, {
        apiKey,
        model: model as any,
        tone: settings.aiTone,
        focusArea: settings.aiFocusArea,
      })
    } catch (error) {
      console.error("Error with OpenAI API, falling back to mock:", error)
      // Fall back to mock on error
      return await generateInsightMock(lead)
    }
  }

  // Use mock data if no API key
  return await generateInsightMock(lead)
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const { leadId, leadIds } = body as { leadId?: string; leadIds?: string[] }

    // Handle bulk generation
    if (leadIds && Array.isArray(leadIds)) {
      const insights = []
      for (const id of leadIds) {
        const lead = await getLeadById(userId, id, supabase)
        if (!lead) continue

        // Check if insight already exists
        const { data: existing } = await supabase
          .from("ai_insights")
          .select("id")
          .eq("user_id", userId)
          .eq("lead_id", id)
          .maybeSingle()

        if (existing) continue // Skip if insight already exists

        const insightData = await generateInsightForLead(lead, userId, supabase)
        const insightWithLead = {
          ...insightData,
          leadId: id,
          leadName: lead.businessName,
        }
        const insight = await createAiInsight(userId, insightWithLead, supabase)
        insights.push(insight)
      }
      return NextResponse.json({ insights, count: insights.length }, { status: 201 })
    }

    // Single lead generation
    if (!leadId) {
      return NextResponse.json({ error: "leadId is required" }, { status: 400 })
    }

    // Get the lead
    const lead = await getLeadById(userId, leadId, supabase)
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    }

    // Check if insight already exists
    const { data: existingInsight } = await supabase
      .from("ai_insights")
      .select("*")
      .eq("user_id", userId)
      .eq("lead_id", leadId)
      .maybeSingle()

    if (existingInsight) {
      return NextResponse.json(
        { error: "Insight already exists for this lead", existingId: existingInsight.id },
        { status: 409 }
      )
    }

    // Generate insight
    const insightData = await generateInsightForLead(lead, userId, supabase)
    const insightWithLead = {
      ...insightData,
      leadId,
      leadName: lead.businessName,
    }

    // Save insight
    const insight = await createAiInsight(userId, insightWithLead, supabase)

    return NextResponse.json({ insight }, { status: 201 })
  } catch (error: any) {
    console.error("AI insight generate error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to generate insight" },
      { status: getErrorStatus(error) }
    )
  }
}
