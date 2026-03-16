import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { dodoPayments, isDodoTestMode } from "@/lib/dodo-payments/client"
import { getDodoProductId } from "@/lib/dodo-payments/products"
import type { PlanId, BillingInterval } from "@/lib/subscription/plans"
import { isUpgrade, isDowngrade, isBillingIntervalUpgrade } from "@/lib/subscription/plan-comparison"

export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const supabase = await createServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Parse request body
    const body = await request.json()
    const { planId, interval, discountCode }: { 
      planId: PlanId
      interval: BillingInterval
      discountCode?: string
    } = body

    if (!planId || !interval) {
      return NextResponse.json({ error: "Missing planId or interval" }, { status: 400 })
    }

    if (planId === "early_adopter" && process.env.NEXT_PUBLIC_EARLY_ADOPTER_SIGNUPS_OPEN === "false") {
      return NextResponse.json(
        { error: "Early Adopter plan is not available for new signups at this time." },
        { status: 400 }
      )
    }

    // Get user's current subscription
    const adminSupabase = createAdminClient()
    const { data: profile } = await adminSupabase
      .from("user_profiles")
      .select("dodo_subscription_id, subscription_type, billing_interval")
      .eq("user_id", user.id)
      .single()

    if (!profile?.dodo_subscription_id) {
      return NextResponse.json(
        { error: "No active subscription found. Please create a new subscription first." },
        { status: 400 }
      )
    }

    // Check if user is trying to change to the same plan
    if (profile.subscription_type === planId && profile.billing_interval === interval) {
      return NextResponse.json(
        { error: "You are already on this plan" },
        { status: 400 }
      )
    }

    // Get new product ID
    const newProductId = getDodoProductId(planId, interval)

    // Determine if this is an upgrade or downgrade
    const planUpgrade = isUpgrade(profile.subscription_type as PlanId, planId)
    const planDowngrade = isDowngrade(profile.subscription_type as PlanId, planId)
    const billingUpgrade = isBillingIntervalUpgrade(
      profile.subscription_type as PlanId,
      profile.billing_interval as BillingInterval,
      planId,
      interval
    )
    const isYearlyToMonthlySamePlan = profile.subscription_type === planId && profile.billing_interval === "yearly" && interval === "monthly"
    const isYearlyToYearlyUpgrade = planUpgrade && profile.billing_interval === "yearly" && interval === "yearly"
    const isScheduledChange =
      planDowngrade ||
      isYearlyToMonthlySamePlan ||
      isYearlyToYearlyUpgrade

    // Scheduled: downgrades (any→any at period end), yearly→monthly, yearly→yearly upgrade. No Dodo call now; cron applies at effective_at.
    if (isScheduledChange) {
      try {
        const dodoSub = await dodoPayments.subscriptions.retrieve(profile.dodo_subscription_id)
        const nextBillingAt = (dodoSub as { next_billing_date?: string }).next_billing_date
        if (!nextBillingAt) {
          return NextResponse.json(
            { error: "Could not determine next billing date. Please try again or contact support." },
            { status: 400 }
          )
        }
        const currentProductId = getDodoProductId(profile.subscription_type as PlanId, profile.billing_interval as BillingInterval)
        const changeType = isYearlyToYearlyUpgrade ? "upgrade" : "downgrade"
        await adminSupabase.from("scheduled_downgrades").insert({
          subscription_id: profile.dodo_subscription_id,
          user_id: user.id,
          current_product_id: currentProductId,
          target_product_id: newProductId,
          target_plan_id: planId,
          target_interval: interval,
          change_type: changeType,
          effective_at: nextBillingAt,
          status: "pending",
        })
        const updateData: Record<string, unknown> = {
          has_ever_had_paid_subscription: true,
          last_plan_change_at: new Date().toISOString(),
        }
        if (isYearlyToYearlyUpgrade) {
          updateData.pending_upgrade_to = planId
          updateData.pending_upgrade_interval = interval
          updateData.pending_downgrade_to = null
          updateData.pending_downgrade_interval = null
          updateData.pending_billing_interval = null
        } else {
          updateData.pending_downgrade_to = planId
          updateData.pending_downgrade_interval = interval
          updateData.pending_upgrade_to = null
          updateData.pending_upgrade_interval = null
          if (isYearlyToMonthlySamePlan) {
            updateData.pending_billing_interval = interval
          } else {
            updateData.pending_billing_interval = null
          }
        }
        await adminSupabase.from("user_profiles").update(updateData).eq("user_id", user.id)

        const planNames: Record<string, string> = { early_adopter: "Early Adopter", starter: "Starter", growth: "Growth", business: "Business" }
        const fromLabel = `${planNames[profile.subscription_type] || profile.subscription_type} (${profile.billing_interval})`
        const toLabel = `${planNames[planId] || planId} (${interval})`
        try {
          const { data: userData } = await adminSupabase.auth.admin.getUserById(user.id)
          const email = userData?.user?.email || user.id
          await adminSupabase.from("notifications").insert({
            type: "plan_change",
            title: `Scheduled: ${fromLabel} → ${toLabel}`,
            description: `User ${email} scheduled plan change at end of billing cycle (${nextBillingAt}).`,
            read: false,
          })
        } catch (_) {}
        return NextResponse.json({
          success: true,
          message: isYearlyToYearlyUpgrade ? "Upgrade scheduled for end of yearly plan" : "Downgrade scheduled for next billing date",
          scheduled: true,
          effectiveAt: nextBillingAt,
          subscription: { id: profile.dodo_subscription_id, planId, interval },
        })
      } catch (err: unknown) {
        console.error("Error scheduling plan change:", err)
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Failed to schedule plan change" },
          { status: 500 }
        )
      }
    }

    // Immediate changes: determine proration and call Dodo
    let prorationMode: "prorated_immediately" | "full_immediately" | "difference_immediately" = "prorated_immediately"
    if (planUpgrade || billingUpgrade) {
      if (profile.billing_interval === "yearly" && interval === "yearly") {
        prorationMode = "difference_immediately"
      } else if (profile.billing_interval === "monthly" && interval === "monthly") {
        prorationMode = "full_immediately"
      } else if (profile.billing_interval === "monthly" && interval === "yearly") {
        prorationMode = "full_immediately"
      } else {
        prorationMode = "prorated_immediately"
      }
    } else if (profile.subscription_type === planId && profile.billing_interval === "monthly" && interval === "yearly") {
      prorationMode = "prorated_immediately"
    }

    try {
      const isTestMode = isDodoTestMode()
      const baseUrl = isTestMode ? "https://test.dodopayments.com" : "https://live.dodopayments.com"
      const isImmediateCharge = planUpgrade || billingUpgrade || (profile.subscription_type === planId && profile.billing_interval === "monthly" && interval === "yearly")
      const body: Record<string, unknown> = {
        product_id: newProductId,
        quantity: 1,
        proration_billing_mode: prorationMode,
      }
      if (isImmediateCharge) {
        body.on_payment_failure = "prevent_change"
      }

      const response = await fetch(
        `${baseUrl}/subscriptions/${profile.dodo_subscription_id}/change-plan`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${process.env.DODO_PAYMENTS_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      )

      const errorText = await response.text()
      if (!response.ok) {
        console.error("Failed to change plan:", response.status, errorText)
        const isPaymentFailure = response.status === 402 || response.status === 400 ||
          /payment|declined|card|failed|insufficient/i.test(errorText)
        const message = isPaymentFailure
          ? "Failed to upgrade. Payment failed. Please update your payment method and try again."
          : (errorText || "Unknown error").replace(/^[^:]*:\s*/, "")
        return NextResponse.json(
          { error: message, code: isPaymentFailure ? "payment_failed" : "change_plan_failed" },
          { status: response.status }
        )
      }

      let data: unknown = {}
      try {
        if (errorText?.trim()) data = JSON.parse(errorText)
      } catch {
        data = { success: true }
      }
      console.log("Plan changed successfully, response:", data)

      // Cancel any pending scheduled plan changes for this subscription
      await adminSupabase
        .from("scheduled_downgrades")
        .update({ status: "cancelled" })
        .eq("subscription_id", profile.dodo_subscription_id)
        .eq("status", "pending")

      const { data: fullProfile } = await adminSupabase
        .from("user_profiles")
        .select("has_ever_had_paid_subscription")
        .eq("user_id", user.id)
        .single()

      const updateData: Record<string, unknown> = {
        has_ever_had_paid_subscription: true,
        last_plan_change_at: new Date().toISOString(),
        subscription_type: planId,
        current_plan_id: planId,
        billing_interval: interval,
        pending_downgrade_to: null,
        pending_downgrade_interval: null,
        pending_billing_interval: null,
        pending_upgrade_to: null,
        pending_upgrade_interval: null,
      }
      if (planId === "starter" && !fullProfile?.has_ever_had_paid_subscription) {
        const trialEnd = new Date()
        trialEnd.setDate(trialEnd.getDate() + 3)
        updateData.trial_end_date = trialEnd.toISOString()
      } else {
        updateData.trial_end_date = null
      }
      if (planId === "growth" || planId === "business") {
        updateData.trial_end_date = null
      }

      await adminSupabase.from("user_profiles").update(updateData).eq("user_id", user.id)

      const planNames: Record<string, string> = { early_adopter: "Early Adopter", starter: "Starter", growth: "Growth", business: "Business" }
      const fromLabel = `${planNames[profile.subscription_type] || profile.subscription_type} (${profile.billing_interval})`
      const toLabel = `${planNames[planId] || planId} (${interval})`
      try {
        const { data: userData } = await adminSupabase.auth.admin.getUserById(user.id)
        const email = userData?.user?.email || user.id
        await adminSupabase.from("notifications").insert({
          type: "plan_change",
          title: `User upgraded: ${fromLabel} → ${toLabel}`,
          description: `User ${email} upgraded plan.`,
          read: false,
        })
      } catch (_) {}

      return NextResponse.json({
        success: true,
        message: "Plan changed successfully",
        subscription: { id: profile.dodo_subscription_id, planId, interval },
      })
    } catch (error: unknown) {
      console.error("Error changing plan:", error)
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Failed to change plan" },
        { status: 500 }
      )
    }
  } catch (error: any) {
    console.error("Error in change-plan route:", error)
    return NextResponse.json(
      { error: error.message || "Failed to process request" },
      { status: 500 }
    )
  }
}
