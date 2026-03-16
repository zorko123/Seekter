import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

/** PATCH - Resume user (set subscription_status from on_hold back to active). Use when admin had suspended them or after they fixed payment. */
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
    if (!id) {
      return NextResponse.json({ error: "Missing user ID" }, { status: 400 })
    }

    const adminClient = createAdminClient()
    const { data: profile } = await adminClient
      .from("user_profiles")
      .select("subscription_status")
      .eq("user_id", id)
      .single()

    if (!profile) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }
    if (profile.subscription_status !== "on_hold" && profile.subscription_status !== "on hold") {
      return NextResponse.json(
        { error: "User is not on hold. Only on_hold users can be resumed." },
        { status: 400 }
      )
    }

    const { error } = await adminClient
      .from("user_profiles")
      .update({ subscription_status: "active" })
      .eq("user_id", id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, message: "User resumed; subscription is active again." })
  } catch (e) {
    console.error("Error resuming user:", e)
    return NextResponse.json({ error: "Failed to resume user" }, { status: 500 })
  }
}
