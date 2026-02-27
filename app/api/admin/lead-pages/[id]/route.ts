import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"
import {
  getAdminLeadPageById,
  updateLeadPage,
  deleteLeadPage,
} from "@/lib/supabase/queries/lead-pages"
import type { LeadPageSignal } from "@/lib/supabase/queries/lead-pages"

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }
    const { id } = await params
    const admin = createAdminClient()
    const page = await getAdminLeadPageById(id, admin)
    if (!page) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }
    return NextResponse.json({ page })
  } catch (e: unknown) {
    console.error(e)
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to fetch lead page" },
      { status: 500 }
    )
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }
    const { id } = await params
    const body = (await request.json()) as {
      title?: string
      paragraph?: string
      slug?: string
      lead_ids?: string[]
      signal?: LeadPageSignal | null
      is_expired?: boolean
    }
    const admin = createAdminClient()
    const existing = await getAdminLeadPageById(id, admin)
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }
    const updates: Parameters<typeof updateLeadPage>[1] = {}
    if (body.title !== undefined) updates.title = body.title
    if (body.paragraph !== undefined) updates.paragraph = body.paragraph
    if (body.slug !== undefined) updates.slug = body.slug.trim().toLowerCase().replace(/\s+/g, "-")
    if (body.lead_ids !== undefined) updates.lead_ids = Array.isArray(body.lead_ids) ? body.lead_ids : []
    if (body.signal !== undefined) updates.signal = body.signal
    if (body.is_expired !== undefined) updates.is_expired = Boolean(body.is_expired)
    const page = await updateLeadPage(id, updates, admin)
    return NextResponse.json({ page })
  } catch (e: unknown) {
    console.error(e)
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to update lead page" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }
    const { id } = await params
    const admin = createAdminClient()
    await deleteLeadPage(id, admin)
    return NextResponse.json({ success: true })
  } catch (e: unknown) {
    console.error(e)
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to delete lead page" },
      { status: 500 }
    )
  }
}
