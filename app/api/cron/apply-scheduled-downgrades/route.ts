/**
 * Cron: apply scheduled downgrades where effective_at <= now.
 * Calls Dodo changePlan with full_immediately (no refund/credit), then marks row applied and updates user_profiles.
 * Secure with CRON_SECRET: Authorization: Bearer <CRON_SECRET>
 * Run hourly (e.g. Vercel Cron or Supabase pg_cron hitting this URL).
 */
import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { isDodoTestMode } from "@/lib/dodo-payments/client"

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  const cronSecret = process.env.CRON_SECRET
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const now = new Date().toISOString()
  const adminSupabase = createAdminClient()
  const baseUrl = isDodoTestMode() ? "https://test.dodopayments.com" : "https://live.dodopayments.com"
  const apiKey = process.env.DODO_PAYMENTS_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: "DODO_PAYMENTS_API_KEY not set" }, { status: 500 })
  }

  const { data: rows, error: fetchError } = await adminSupabase
    .from("scheduled_downgrades")
    .select("id, subscription_id, user_id, target_product_id, target_plan_id, target_interval, change_type")
    .eq("status", "pending")
    .lte("effective_at", now)

  if (fetchError) {
    console.error("[apply-scheduled-downgrades] Fetch error:", fetchError)
    return NextResponse.json({ error: fetchError.message }, { status: 500 })
  }

  const results: { id: string; status: "applied" | "failed"; error?: string }[] = []

  for (const row of rows ?? []) {
    try {
      const res = await fetch(
        `${baseUrl}/subscriptions/${row.subscription_id}/change-plan`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            product_id: row.target_product_id,
            quantity: 1,
            proration_billing_mode: "full_immediately",
          }),
        }
      )
      const text = await res.text()

      if (!res.ok) {
        console.error(`[apply-scheduled-downgrades] Dodo failed for ${row.subscription_id}:`, res.status, text)
        await adminSupabase
          .from("scheduled_downgrades")
          .update({ status: "failed" })
          .eq("id", row.id)
        results.push({ id: row.id, status: "failed", error: text })
        continue
      }

      await adminSupabase
        .from("scheduled_downgrades")
        .update({ status: "applied", applied_at: now })
        .eq("id", row.id)

      const profileUpdate: Record<string, unknown> = {
        subscription_type: row.target_plan_id,
        current_plan_id: row.target_plan_id,
        billing_interval: row.target_interval,
        pending_downgrade_to: null,
        pending_downgrade_interval: null,
        pending_billing_interval: null,
        pending_upgrade_to: null,
        pending_upgrade_interval: null,
        last_plan_change_at: now,
      }
      await adminSupabase.from("user_profiles").update(profileUpdate).eq("user_id", row.user_id)

      const isUpgrade = row.change_type === "upgrade"
      try {
        const { data: userData } = await adminSupabase.auth.admin.getUserById(row.user_id)
        const email = userData?.user?.email || row.user_id
        const planNames: Record<string, string> = { early_adopter: "Early Adopter", starter: "Starter", growth: "Growth", business: "Business" }
        const toLabel = planNames[row.target_plan_id] || row.target_plan_id
        await adminSupabase.from("notifications").insert({
          type: "plan_change",
          title: isUpgrade ? `User upgraded (at renewal): → ${toLabel} (${row.target_interval})` : `User downgraded (at renewal): → ${toLabel} (${row.target_interval})`,
          description: isUpgrade ? `User ${email} upgraded plan at end of billing cycle.` : `User ${email} downgraded plan at end of billing cycle (no refund).`,
          read: false,
        })
      } catch (_) {}

      results.push({ id: row.id, status: "applied" })
    } catch (e) {
      const err = e instanceof Error ? e.message : String(e)
      console.error("[apply-scheduled-downgrades] Error for row", row.id, err)
      await adminSupabase
        .from("scheduled_downgrades")
        .update({ status: "failed" })
        .eq("id", row.id)
      results.push({ id: row.id, status: "failed", error: err })
    }
  }

  return NextResponse.json({ ok: true, processed: results.length, results })
}
