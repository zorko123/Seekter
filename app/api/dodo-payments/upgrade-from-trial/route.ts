import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { PLANS } from "@/lib/subscription/plans"
import { dodoPayments } from "@/lib/dodo-payments/client"

/**
 * End Starter trial now and charge the existing subscription.
 * Updates Dodo subscription next_billing_date to now+3s so Dodo charges immediately;
 * discount (cycle 2) applies to that charge. No new checkout.
 * Inserts a payment record so dashboard, recent sales, revenue, and affiliate see the sale
 * (webhook may update it later when Dodo sends subscription.renewed).
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const adminSupabase = createAdminClient()
    const { data: profile, error: profileError } = await adminSupabase
      .from("user_profiles")
      .select("subscription_type, trial_end_date, dodo_subscription_id, billing_interval, dodo_customer_id")
      .eq("user_id", user.id)
      .single()

    if (profileError || !profile) {
      return NextResponse.json({ error: "Failed to fetch user profile" }, { status: 500 })
    }

    const isStarterTrial =
      profile.subscription_type === "starter" &&
      profile.trial_end_date &&
      new Date(profile.trial_end_date) > new Date() &&
      profile.dodo_subscription_id

    if (!isStarterTrial) {
      return NextResponse.json({ error: "User is not on Starter trial" }, { status: 400 })
    }

    // Update DB first so UI shows paid immediately (webhook may run later)
    const { data: updated, error: updateError } = await adminSupabase
      .from("user_profiles")
      .update({
        trial_end_date: null,
        has_ever_had_paid_subscription: true,
        last_plan_change_at: new Date().toISOString(),
      })
      .eq("user_id", user.id)
      .select("user_id, trial_end_date, has_ever_had_paid_subscription")
      .single()

    if (updateError || !updated) {
      console.error("[upgrade-from-trial] Profile update failed:", updateError)
      return NextResponse.json({ error: "Failed to update subscription" }, { status: 500 })
    }

    console.log("[upgrade-from-trial] Profile updated:", {
      user_id: updated.user_id,
      trial_end_date: updated.trial_end_date,
      has_ever_had_paid_subscription: updated.has_ever_had_paid_subscription,
    })

    const trialEndInSeconds = new Date(Date.now() + 3000).toISOString()
    await dodoPayments.subscriptions.update(profile.dodo_subscription_id, {
      next_billing_date: trialEndInSeconds,
    })

    // Insert payment record so dashboard, recent sales, revenue, and affiliate show this sale.
    // Webhook may update this row when Dodo sends subscription.renewed (real dodo_payment_id and amount).
    const billingInterval = (profile.billing_interval as "monthly" | "yearly") || "monthly"
    const planPrice = billingInterval === "monthly" ? PLANS.starter.monthlyPrice : PLANS.starter.yearlyPrice / 12
    const { data: checkoutRow } = await adminSupabase
      .from("checkout_sessions")
      .select("discount_code")
      .eq("dodo_subscription_id", profile.dodo_subscription_id)
      .not("discount_code", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
    const discountCode = checkoutRow?.discount_code || null
    const amountPaid = discountCode ? planPrice * 0.8 : planPrice
    const placeholderPaymentId = `upgrade-from-trial-${profile.dodo_subscription_id}-${Date.now()}`

    const { error: payErr } = await adminSupabase.from("payments").insert({
      user_id: user.id,
      dodo_customer_id: profile.dodo_customer_id || null,
      dodo_subscription_id: profile.dodo_subscription_id,
      dodo_checkout_session_id: null,
      dodo_payment_id: placeholderPaymentId,
      amount_paid: amountPaid,
      amount_original: planPrice,
      currency: "USD",
      plan_id: "starter",
      billing_interval: billingInterval,
      discount_code: discountCode,
      referral_code: null,
      payment_status: "completed",
      payment_date: new Date().toISOString(),
    })

    if (payErr) {
      console.error("[upgrade-from-trial] Payment insert failed (dashboard/affiliate may miss this sale):", payErr)
    } else {
      console.log("[upgrade-from-trial] Payment recorded:", amountPaid, discountCode ? `discount: ${discountCode}` : "")
    }

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    console.error("Error upgrading from trial:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to end trial" },
      { status: 500 }
    )
  }
}
