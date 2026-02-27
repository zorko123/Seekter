import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"
import {
  getAdminLeadPages,
  createLeadPage,
  type LeadPageRow,
  type LeadPageSignal,
} from "@/lib/supabase/queries/lead-pages"

export async function GET() {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }
    const admin = createAdminClient()
    const pages = await getAdminLeadPages(admin)
    return NextResponse.json({ pages })
  } catch (e: unknown) {
    console.error(e)
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to fetch lead pages" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }
    const body = (await request.json()) as {
      title?: string
      paragraph?: string
      slug?: string
      lead_ids?: string[]
      signal?: LeadPageSignal | null
      is_expired?: boolean
    }
    const { title, paragraph, slug, lead_ids, signal, is_expired } = body
    if (!title || !slug) {
      return NextResponse.json({ error: "Title and slug required" }, { status: 400 })
    }
    const admin = createAdminClient()
    const page = await createLeadPage(
      {
        title,
        paragraph: paragraph ?? null,
        slug: slug.trim().toLowerCase().replace(/\s+/g, "-"),
        lead_ids: Array.isArray(lead_ids) ? lead_ids : [],
        signal: signal ?? null,
        is_expired: Boolean(is_expired),
        created_by: userId,
      },
      admin
    )
    return NextResponse.json({ page })
  } catch (e: unknown) {
    console.error(e)
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to create lead page" },
      { status: 500 }
    )
  }
}
