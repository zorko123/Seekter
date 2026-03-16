import { NextResponse } from "next/server"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { getUserProfile } from "@/lib/supabase/queries/user-profiles"

/** POST: Submit Refer & Earn application (logged-in users only). */
export async function POST() {
  try {
    const supabase = await createServerClient()
    const userId = await requireAuthServer()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.email) {
      return NextResponse.json({ error: "User email not found" }, { status: 400 })
    }
    const profile = await getUserProfile(userId, supabase)
    const name = profile?.name ?? user.user_metadata?.name ?? null

    const admin = createAdminClient()
    const { error } = await admin.from("navbar_applications").insert({
      type: "refer_and_earn",
      user_id: user.id,
      email: user.email,
      name,
      post_url: null,
    })

    if (error) {
      console.error("Referral application insert error:", error)
      return NextResponse.json({ error: "Failed to submit application" }, { status: 500 })
    }
    return NextResponse.json({ success: true })
  } catch (err: any) {
    const status = getErrorStatus(err)
    return NextResponse.json({ error: err?.message || "Unauthorized" }, { status })
  }
}
