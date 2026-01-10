import { createServerClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  try {
    const supabase = await createServerClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const stage = searchParams.get("stage")
    const limit = parseInt(searchParams.get("limit") || "500")

    let query = supabase
      .from("rejected_leads")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(limit)

    if (stage && stage !== "all") {
      query = query.eq("rejection_stage", stage)
    }

    const { data, error } = await query

    if (error) {
      console.error("Error fetching rejected leads:", error)
      return NextResponse.json({ error: "Failed to fetch rejected leads" }, { status: 500 })
    }

    console.log(`[Rejected Leads API] Fetched ${data?.length || 0} rejected leads for user ${user.id}`)

    // Transform from snake_case to camelCase
    const transformedData = (data || []).map((item: any) => ({
      id: item.id,
      source: item.source,
      businessName: item.business_name,
      websiteUrl: item.website_url,
      rejectionReason: item.rejection_reason,
      rejectionStage: item.rejection_stage,
      confidenceScore: item.confidence_score,
      aiDecision: item.ai_decision,
      aiReason: item.ai_reason,
      aiConfidence: item.ai_confidence !== null && item.ai_confidence !== undefined ? Number(item.ai_confidence) : null,
      notes: item.notes || "",
      tags: item.tags || [],
      searchNiche: item.search_niche,
      searchCity: item.search_city,
      userId: item.user_id,
      userEmail: user.email,
      createdAt: item.created_at,
    }))

    return NextResponse.json(transformedData)
  } catch (error) {
    console.error("Rejected leads API error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const rejectedLeads = Array.isArray(body) ? body : [body]

    // Transform from camelCase to snake_case
    const transformedLeads = rejectedLeads.map((lead: any) => ({
      user_id: user.id,
      source: lead.source || "website",
      business_name: lead.businessName,
      website_url: lead.websiteUrl,
      rejection_reason: lead.rejectionReason,
      rejection_stage: lead.rejectionStage,
      confidence_score: lead.confidenceScore,
      ai_decision: lead.aiDecision,
      ai_reason: lead.aiReason,
      ai_confidence: lead.aiConfidence,
      notes: lead.notes || "",
      tags: lead.tags || [],
      search_niche: lead.searchNiche,
      search_city: lead.searchCity,
    }))

    const { data, error } = await supabase
      .from("rejected_leads")
      .insert(transformedLeads)
      .select()

    if (error) {
      console.error("Error saving rejected leads:", error)
      return NextResponse.json({ error: "Failed to save rejected leads" }, { status: 500 })
    }

    return NextResponse.json({ success: true, count: data?.length || 0 })
  } catch (error) {
    console.error("Rejected leads API error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createServerClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { id, ids, notes, tags } = body

    // Bulk update
    if (ids && Array.isArray(ids) && ids.length > 0) {
      const updates: any = {}
      if (notes !== undefined) updates.notes = notes
      if (tags !== undefined) updates.tags = tags

      const { error } = await supabase
        .from("rejected_leads")
        .update(updates)
        .in("id", ids)
        .eq("user_id", user.id)

      if (error) {
        console.error("Error bulk updating rejected leads:", error)
        return NextResponse.json({ error: "Failed to update rejected leads" }, { status: 500 })
      }

      return NextResponse.json({ success: true, count: ids.length })
    }

    // Single update
    if (id) {
      const updates: any = {}
      if (notes !== undefined) updates.notes = notes
      if (tags !== undefined) updates.tags = tags

      const { error } = await supabase
        .from("rejected_leads")
        .update(updates)
        .eq("id", id)
        .eq("user_id", user.id)

      if (error) {
        console.error("Error updating rejected lead:", error)
        return NextResponse.json({ error: "Failed to update rejected lead" }, { status: 500 })
      }

      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: "Missing id or ids" }, { status: 400 })
  } catch (error) {
    console.error("Rejected leads API error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createServerClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    const idsParam = searchParams.get("ids")

    // Bulk delete
    if (idsParam) {
      const ids = idsParam.split(",")
      const { error } = await supabase
        .from("rejected_leads")
        .delete()
        .in("id", ids)
        .eq("user_id", user.id)

      if (error) {
        console.error("Error bulk deleting rejected leads:", error)
        return NextResponse.json({ error: "Failed to delete rejected leads" }, { status: 500 })
      }

      return NextResponse.json({ success: true, count: ids.length })
    }

    if (id) {
      // Delete specific rejected lead
      const { error } = await supabase
        .from("rejected_leads")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id)

      if (error) {
        console.error("Error deleting rejected lead:", error)
        return NextResponse.json({ error: "Failed to delete rejected lead" }, { status: 500 })
      }
    } else {
      // Clear all rejected leads for user
      const { error } = await supabase
        .from("rejected_leads")
        .delete()
        .eq("user_id", user.id)

      if (error) {
        console.error("Error clearing rejected leads:", error)
        return NextResponse.json({ error: "Failed to clear rejected leads" }, { status: 500 })
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Rejected leads API error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
