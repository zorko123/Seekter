import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"

/**
 * Cron: find users on Starter whose trial has ended (trial_end_date < now)
 * and who have not yet upgraded (has_ever_had_paid_subscription = false).
 * They will see "Upgrade now" on the pricing page.
 * Optionally use this list to send reminder emails with a link to /pricing.
 *
 * Secure with CRON_SECRET: Authorization: Bearer <CRON_SECRET>
 * vercel.json: { "path": "/api/cron/auto-upgrade-trial", "schedule": "0 10 * * *" }
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  const cronSecret = process.env.CRON_SECRET
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const supabase = createAdminClient()
  const now = new Date().toISOString()

  const { data: users, error } = await supabase
    .from("user_profiles")
    .select("user_id, trial_end_date")
    .eq("subscription_type", "starter")
    .eq("has_ever_had_paid_subscription", false)
    .not("trial_end_date", "is", null)
    .lt("trial_end_date", now)

  if (error) {
    console.error("[auto-upgrade-trial] Error fetching trial-ended users:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({
    count: users?.length ?? 0,
    trial_ended_user_ids: users?.map((u) => u.user_id) ?? [],
    message:
      "Trial-ended users will see Upgrade now on /pricing. Optionally send them a reminder email with link to /pricing.",
  })
}
