import { NextResponse } from "next/server"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

/** GET: List all navbar applications (Refer & Earn + Share & Get Rewarded). Admin only. */
export async function GET() {
  try {
    const supabase = await createServerClient()
    const userId = await requireAuthServer()
    const adminUser = await isAdmin(userId, supabase)
    if (!adminUser) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const admin = createAdminClient()
    const { data, error } = await admin
      .from("navbar_applications")
      .select("id, type, user_id, email, name, post_url, created_at")
      .order("created_at", { ascending: false })

    if (error) {
      console.error("Admin applications list error:", error)
      return NextResponse.json({ error: "Failed to load applications" }, { status: 500 })
    }

    return NextResponse.json({
      applications: (data || []).map((row) => ({
        id: row.id,
        type: row.type,
        userId: row.user_id,
        email: row.email,
        name: row.name,
        postUrl: row.post_url,
        createdAt: row.created_at,
      })),
    })
  } catch (err: any) {
    const status = getErrorStatus(err)
    return NextResponse.json({ error: err?.message || "Unauthorized" }, { status })
  }
}
