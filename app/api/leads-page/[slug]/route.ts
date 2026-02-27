import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { getLeadPageBySlug } from "@/lib/supabase/queries/lead-pages"
import { transformLeadFromDB } from "@/lib/supabase/queries/leads"

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const admin = createAdminClient()
    const page = await getLeadPageBySlug(slug, admin)
    if (!page) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }
    let leads: ReturnType<typeof transformLeadFromDB>[] = []
    if (page.lead_ids.length > 0 && page.created_by) {
      const { data: rows, error } = await admin
        .from("leads")
        .select("*")
        .eq("user_id", page.created_by)
        .in("id", page.lead_ids)
      if (!error && rows?.length) {
        leads = rows.map(transformLeadFromDB)
        // Preserve order of lead_ids
        const order = new Map(page.lead_ids.map((id, i) => [id, i]))
        leads.sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999))
      }
    }
    return NextResponse.json({
      page: {
        id: page.id,
        title: page.title,
        paragraph: page.paragraph,
        slug: page.slug,
        signal: page.signal,
        is_expired: page.is_expired,
      },
      leads,
    })
  } catch (e: unknown) {
    console.error(e)
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to fetch lead page" },
      { status: 500 }
    )
  }
}
