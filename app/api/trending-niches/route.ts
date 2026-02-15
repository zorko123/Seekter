import { NextResponse } from "next/server"
import { unstable_noStore } from "next/cache"
import { createAdminClient } from "@/lib/supabase/admin-server"

// Always fetch fresh from DB so new refresh data shows immediately
export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET() {
  unstable_noStore()
  try {
    const supabase = createAdminClient()
    const { data: rows, error } = await supabase
      .from("trending_niches_cache")
      .select("niche, monthly_searches, source, category_name, lead_score, reason, target_business, service_to_sell")
      .order("sort_order", { ascending: true })

    if (error) {
      console.error("Trending niches cache read error:", error)
      return NextResponse.json({ niches: [] })
    }

    const niches = (rows ?? []).map((r) => ({
      niche: r.niche,
      monthlySearches: r.monthly_searches ?? 0,
      source: r.source as "website" | "client",
      categoryName: r.category_name ?? "Trending",
      leadScore: r.lead_score ?? null,
      reason: r.reason ?? null,
      targetBusiness: r.target_business ?? null,
      serviceToSell: r.service_to_sell ?? null,
    }))

    return NextResponse.json(
      { niches },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    )
  } catch {
    return NextResponse.json({ niches: [] })
  }
}
