import { NextRequest, NextResponse } from "next/server"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import { getLeadById } from "@/lib/supabase/queries/leads"
import { createAiInsight } from "@/lib/supabase/queries/ai-insights"
import { getUserSettings } from "@/lib/supabase/queries/settings"
import { generateInsight } from "@/lib/services/ai-service"
import { checkCanPerformAction } from "@/lib/subscription/check"
import { incrementUsage } from "@/lib/subscription/increment-usage"
import type { AiInsight, Lead } from "@/lib/seekter/types"

async function generateInsightForLead(lead: Lead, userId: string, supabase: any): Promise<Omit<AiInsight, "id" | "generatedAt">> {
  // Get user settings for AI preferences
  const settings = await getUserSettings(userId, supabase)
  
  // Get model from settings
  const model = settings.aiModel || "auto"

  const apiKey = process.env.OPENAI_API_KEY

  if (!apiKey) {
    throw new Error("AI insights are not configured. Missing API key.")
  }

  try {
    return await generateInsight(lead, {
      apiKey,
      model: model as any,
      tone: settings.aiTone,
      focusArea: settings.aiFocusArea,
      serviceExpertise: settings.aiServiceExpertise,
    })
  } catch (error) {
    console.error("AI insight generate error:", error)
    throw new Error("AI insight failed. Please try again later.")
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const { leadId, leadIds } = body as { leadId?: string; leadIds?: string[] }

    // Handle bulk generation
    if (leadIds && Array.isArray(leadIds)) {
      // First, filter out leads that already have insights
      const leadsToProcess = []
      for (const id of leadIds) {
        const { data: existing } = await supabase
          .from("ai_insights")
          .select("id")
          .eq("user_id", userId)
          .eq("lead_id", id)
          .maybeSingle()
        
        if (!existing) {
          leadsToProcess.push(id)
        }
      }

      if (leadsToProcess.length === 0) {
        return NextResponse.json(
          { error: "All selected leads already have insights" },
          { status: 409 }
        )
      }

      // Check usage limits for the number of insights we'll generate
      for (let i = 0; i < leadsToProcess.length; i++) {
        const check = await checkCanPerformAction(userId, "ai_insight")
        if (!check.allowed) {
          return NextResponse.json(
            { error: check.reason || "Usage limit exceeded", upgradeRequired: true },
            { status: 403 }
          )
        }
        await incrementUsage(userId, "ai_insights", 1)
      }

      const insights = []
      for (const id of leadsToProcess) {
        const lead = await getLeadById(userId, id, supabase)
        if (!lead) continue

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

    // Check usage limit before generating
    const check = await checkCanPerformAction(userId, "ai_insight")
    if (!check.allowed) {
      return NextResponse.json(
        { error: check.reason || "Usage limit exceeded", upgradeRequired: true },
        { status: 403 }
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

    // Increment usage after successful generation
    await incrementUsage(userId, "ai_insights", 1)

    return NextResponse.json({ insight }, { status: 201 })
  } catch (error: any) {
    console.error("AI insight generate error:", error)
    const message = error.message || "Failed to generate insight"
    const status = message.includes("AI insights are not configured") ? 503 : getErrorStatus(error)
    return NextResponse.json({ error: message }, { status })
  }
}
