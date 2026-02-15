import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { createServerClient } from "@/lib/supabase/server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

export async function GET(request: NextRequest) {
  try {
    // Check if user is admin (server-side)
    const userId = await requireAuthServer()
    const supabase = await createServerClient()

    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const adminSupabase = createAdminClient()
    const { searchParams } = new URL(request.url)
    const stage = searchParams.get("stage")
    const limit = searchParams.get("limit") ? parseInt(searchParams.get("limit")!) : null // No limit by default
    const filterUserId = searchParams.get("userId") // Optional: filter by specific user

    // First, get a count to verify data exists
    const { count: totalCount, error: countError } = await adminSupabase
      .from("rejected_leads")
      .select("*", { count: "exact", head: true })
    
    console.log(`[Admin Rejected Leads API] Total rejected leads in database: ${totalCount || 0}`)
    
    if (countError) {
      console.error("Error counting rejected leads:", countError)
    }

    // Get all rejected leads (from all users) - no limit by default to get all leads
    let query = adminSupabase
      .from("rejected_leads")
      .select("*")
      .order("created_at", { ascending: false })
    
    if (limit) {
      query = query.limit(limit)
    }

    if (stage && stage !== "all") {
      query = query.eq("rejection_stage", stage)
    }

    if (filterUserId && filterUserId !== "all") {
      query = query.eq("user_id", filterUserId)
    }

    const { data: rejectedLeads, error } = await query

    console.log(`[Admin Rejected Leads API] Fetched ${rejectedLeads?.length || 0} rejected leads from database`)

    if (error) {
      console.error("Error fetching rejected leads:", error)
      console.error("Error details:", JSON.stringify(error, null, 2))
      return NextResponse.json({ error: "Failed to fetch rejected leads", details: error.message }, { status: 500 })
    }

    if (!rejectedLeads || rejectedLeads.length === 0) {
      console.log(`[Admin Rejected Leads API] No rejected leads found. Total count in DB: ${totalCount || 0}`)
      return NextResponse.json([])
    }

    // Get unique user IDs for fetching user names
    const userIds = [...new Set((rejectedLeads || []).map((lead: any) => lead.user_id).filter(Boolean))]
    
    // Get user profiles for display names
    const userMap: Map<string, string> = new Map()
    
    if (userIds.length > 0) {
      const { data: profiles } = await adminSupabase
        .from("user_profiles")
        .select("user_id, name")
        .in("user_id", userIds)

      if (profiles) {
        profiles.forEach((profile) => {
          userMap.set(profile.user_id, profile.name || "Unknown")
        })
      }
    }

    // Transform from snake_case to camelCase and include user info
    // Use user_email directly from rejected_leads table
    const transformedData = (rejectedLeads || []).map((item: any) => {
      const userName = userMap.get(item.user_id) || "Unknown"
      const userEmail = item.user_email || "Unknown"
      
      return {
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
        userName: userName,
        userEmail: userEmail,
        createdAt: item.created_at,
      }
    })

    console.log(`[Admin Rejected Leads API] Returning ${transformedData.length} transformed rejected leads`)
    
    return NextResponse.json(transformedData, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    })
  } catch (error) {
    console.error("Admin rejected leads API error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // Check if user is admin (server-side)
    const userId = await requireAuthServer()
    const supabase = await createServerClient()

    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const adminSupabase = createAdminClient()
    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    const idsParam = searchParams.get("ids")

    // Bulk delete
    if (idsParam) {
      const ids = idsParam.split(",")
      const { error } = await adminSupabase
        .from("rejected_leads")
        .delete()
        .in("id", ids)

      if (error) {
        console.error("Error bulk deleting rejected leads:", error)
        return NextResponse.json({ error: "Failed to delete rejected leads" }, { status: 500 })
      }

      return NextResponse.json({ success: true, count: ids.length })
    }

    if (id) {
      // Delete specific rejected lead
      const { error } = await adminSupabase
        .from("rejected_leads")
        .delete()
        .eq("id", id)

      if (error) {
        console.error("Error deleting rejected lead:", error)
        return NextResponse.json({ error: "Failed to delete rejected lead" }, { status: 500 })
      }
    } else {
      // Clear all rejected leads (admin only)
      const { error } = await adminSupabase
        .from("rejected_leads")
        .delete()
        .neq("id", "00000000-0000-0000-0000-000000000000") // Delete all

      if (error) {
        console.error("Error clearing rejected leads:", error)
        return NextResponse.json({ error: "Failed to clear rejected leads" }, { status: 500 })
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Admin rejected leads API error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    // Check if user is admin (server-side)
    const userId = await requireAuthServer()
    const supabase = await createServerClient()

    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const adminSupabase = createAdminClient()
    const body = await request.json()
    const { id, ids, notes, tags } = body

    // Bulk update
    if (ids && Array.isArray(ids) && ids.length > 0) {
      const updates: any = {}
      if (notes !== undefined) updates.notes = notes
      if (tags !== undefined) updates.tags = tags

      const { error } = await adminSupabase
        .from("rejected_leads")
        .update(updates)
        .in("id", ids)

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

      const { error } = await adminSupabase
        .from("rejected_leads")
        .update(updates)
        .eq("id", id)

      if (error) {
        console.error("Error updating rejected lead:", error)
        return NextResponse.json({ error: "Failed to update rejected lead" }, { status: 500 })
      }

      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: "Missing id or ids" }, { status: 400 })
  } catch (error) {
    console.error("Admin rejected leads API error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
