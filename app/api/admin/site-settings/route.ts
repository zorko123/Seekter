import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

export async function PUT(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { key, value } = body as { key: string; value: Record<string, unknown> }
    if (!key || value === undefined) {
      return NextResponse.json({ error: "Missing key or value" }, { status: 400 })
    }

    const admin = createAdminClient()
    const { error } = await admin
      .from("site_settings")
      .upsert(
        { key, value: value ?? {}, updated_at: new Date().toISOString() },
        { onConflict: "key" }
      )

    if (error) {
      console.error("Error upserting site setting:", error)
      return NextResponse.json({ error: "Failed to save" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
