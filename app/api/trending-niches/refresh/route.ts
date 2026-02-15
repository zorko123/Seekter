import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { pickTopSixForLeads } from "@/lib/trending-niches-ai"

const SERPAPI_BASE = "https://serpapi.com/search"
// https://serpapi.com/google-trends-trending-now-categories — 9 categories, top 15 each, one pool, AI picks top 6
const ALLOWED_CATEGORY_IDS = [3, 18, 11, 7, 10, 8, 2, 9, 16] as const
const CATEGORY_NAMES: Record<number, string> = {
  3: "Business & Finance",
  18: "Technology",
  11: "Real Estate",
  7: "Healthcare",
  10: "Legal & Regulation",
  8: "Home Services",
  2: "Beauty and Fashion",
  9: "Jobs and Education",
  16: "Shopping",
}
const GEO = "US"
const HOURS = 168
const CANDIDATES_PER_CATEGORY = 15
const TOP_N = 6

function requireRefreshAuth(request: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET
  const refreshSecret = process.env.TRENDING_NICHES_REFRESH_SECRET
  const authHeader = request.headers.get("authorization")
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
  const headerSecret = request.headers.get("x-cron-secret") ?? request.headers.get("x-refresh-secret") ?? bearer
  if (cronSecret && headerSecret === cronSecret) return true
  if (refreshSecret && headerSecret === refreshSecret) return true
  return false
}

export async function POST(request: NextRequest) {
  if (!requireRefreshAuth(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const apiKey = process.env.SERPAPI_API_KEY
  if (!apiKey) {
    return NextResponse.json(
      { error: "SERPAPI_API_KEY is not set. Add it to .env.local and restart." },
      { status: 500 }
    )
  }

  try {
    const admin = createAdminClient()
    const allTrends: { query: string; search_volume: number; category_name: string }[] = []

    for (const categoryId of ALLOWED_CATEGORY_IDS) {
      const params = new URLSearchParams({
        engine: "google_trends_trending_now",
        api_key: apiKey,
        geo: GEO,
        hours: String(HOURS),
        category_id: String(categoryId),
        hl: "en",
        no_cache: "true",
      })
      const res = await fetch(`${SERPAPI_BASE}?${params.toString()}`, { cache: "no-store" })
      if (!res.ok) {
        const text = await res.text()
        console.error(`SerpApi trending now (category ${categoryId}) failed:`, res.status, text)
        continue
      }
      const data = await res.json()
      const list = data.trending_searches ?? []
      const categoryName = CATEGORY_NAMES[categoryId] ?? "Trending"
      for (const item of list) {
        const query = (item.query ?? "").trim()
        if (!query) continue
        const searchVolume = typeof item.search_volume === "number" ? item.search_volume : 0
        allTrends.push({ query, search_volume: searchVolume, category_name: categoryName })
      }
    }

    const seen = new Set<string>()
    const pool = allTrends
      .filter((t) => {
        const k = t.query.toLowerCase()
        if (seen.has(k)) return false
        seen.add(k)
        return true
      })
      .sort((a, b) => b.search_volume - a.search_volume)

    const openaiKey = process.env.OPENAI_API_KEY
    const picked = await pickTopSixForLeads(pool, openaiKey)
    const final = picked.slice(0, TOP_N)

    const now = new Date().toISOString()

    const { data: existing } = await admin.from("trending_niches_cache").select("id")
    if (existing?.length) {
      const { error: delError } = await admin
        .from("trending_niches_cache")
        .delete()
        .in("id", existing.map((r) => r.id))
      if (delError) throw delError
    }

    if (final.length > 0) {
      const rows = final.map((t, i) => ({
        niche: t.query,
        monthly_searches: t.search_volume,
        source: "website" as const,
        category_name: t.category_name,
        sort_order: i,
        updated_at: now,
        lead_score: t.lead_score || null,
        reason: t.reason || null,
        target_business: t.target_business || null,
        service_to_sell: t.service_to_sell || null,
      }))
      const { error } = await admin.from("trending_niches_cache").insert(rows)
      if (error) throw error
    }

    const projectRef = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace("https://", "").replace(".supabase.co", "") ?? "unknown"
    return NextResponse.json({
      success: true,
      count: final.length,
      niches: final.map((t) => t.query),
      updated_at: now,
      supabase_project: projectRef,
      ai_used: !!openaiKey,
      message: `Cached ${final.length} trending niches${openaiKey ? " (AI top 6 for lead potential)" : ""}. 9 categories × 1 call = 9 SerpApi/month per run.`,
    })
  } catch (err: unknown) {
    console.error("Trending niches refresh error:", err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to refresh trending niches" },
      { status: 500 }
    )
  }
}
