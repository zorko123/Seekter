import { NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"

/**
 * Cancel a scheduled downgrade (or upgrade). Clears pending_downgrade_to / pending_upgrade_to
 * and marks the scheduled_downgrades row as cancelled.
 */
export async function POST() {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const adminSupabase = createAdminClient()
    const { data: profile } = await adminSupabase
      .from("user_profiles")
      .select("dodo_subscription_id")
      .eq("user_id", user.id)
      .single()

    if (!profile?.dodo_subscription_id) {
      return NextResponse.json({ error: "No subscription found" }, { status: 400 })
    }

    await adminSupabase
      .from("scheduled_downgrades")
      .update({ status: "cancelled" })
      .eq("subscription_id", profile.dodo_subscription_id)
      .eq("status", "pending")

    await adminSupabase
      .from("user_profiles")
      .update({
        pending_downgrade_to: null,
        pending_downgrade_interval: null,
        pending_upgrade_to: null,
        pending_upgrade_interval: null,
        pending_billing_interval: null,
      })
      .eq("user_id", user.id)

    try {
      const { data: authUser } = await adminSupabase.auth.admin.getUserById(user.id)
      const email = authUser?.user?.email || user.id
      await adminSupabase.from("notifications").insert({
        type: "plan_change",
        title: "User cancelled scheduled plan change",
        description: `${email} cancelled their scheduled downgrade/upgrade.`,
        read: false,
      })
    } catch (notifErr) {
      console.error("Failed to create cancel-downgrade notification:", notifErr)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Cancel downgrade error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to cancel downgrade" },
      { status: 500 }
    )
  }
}
