import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"

const MAX_NICHES = 6

// POST: Publish 6 trending niches (admin only). Replaces all existing.
export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const admin = createAdminClient()

    const { data: profile } = await admin
      .from("user_profiles")
      .select("is_admin")
      .eq("user_id", userId)
      .single()

    if (!profile?.is_admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    const body = await request.json()
    const niches = Array.isArray(body.niches) ? body.niches : []

    if (niches.length !== MAX_NICHES) {
      return NextResponse.json(
        { error: `Exactly ${MAX_NICHES} niches are required` },
        { status: 400 }
      )
    }

    for (let i = 0; i < niches.length; i++) {
      const n = niches[i]
      if (!n || typeof n.trendName !== "string" || !n.trendName.trim()) {
        return NextResponse.json(
          { error: `Niche ${i + 1}: trend name is required` },
          { status: 400 }
        )
      }
    }

    const now = new Date().toISOString()

    const { data: existing } = await admin.from("trending_niches_cache").select("id")
    if (existing?.length) {
      const { error: delError } = await admin
        .from("trending_niches_cache")
        .delete()
        .in("id", existing.map((r) => r.id))
      if (delError) {
        console.error("Trending niches delete error:", delError)
        return NextResponse.json({ error: "Failed to replace niches" }, { status: 500 })
      }
    }

    type NicheInput = { trendName?: string; leadPotential?: number; whyUrgent?: string; target?: string; serviceToSell?: string }
    const rows = (niches as NicheInput[]).map((n, i) => ({
      niche: String(n.trendName ?? "").trim(),
      monthly_searches: 0,
      source: "website" as const,
      category_name: null,
      sort_order: i,
      updated_at: now,
      lead_score: typeof n.leadPotential === "number" ? Math.max(1, Math.min(10, n.leadPotential)) : null,
      reason: typeof n.whyUrgent === "string" ? n.whyUrgent.trim().slice(0, 500) : null,
      target_business: typeof n.target === "string" ? n.target.trim().slice(0, 300) : null,
      service_to_sell: typeof n.serviceToSell === "string" ? n.serviceToSell.trim().slice(0, 300) : null,
    }))

    const { error } = await admin.from("trending_niches_cache").insert(rows)
    if (error) {
      console.error("Trending niches insert error:", error)
      return NextResponse.json({ error: "Failed to save niches" }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      count: rows.length,
      message: "Trending niches published. Previous set replaced.",
    })
  } catch (err: unknown) {
    console.error("Trending niches publish error:", err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to publish" },
      { status: 500 }
    )
  }
}
