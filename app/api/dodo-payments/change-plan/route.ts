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

    // Determine proration mode (Dodo: no new checkout – charge on existing subscription)
    // - Yearly to yearly upgrade: difference_immediately (charge only difference for remaining time)
    // - Monthly to monthly upgrade: full_immediately (charge full new plan, no new gateway)
    // - Monthly to yearly: full_immediately (charge full yearly price now)
    // - Yearly to yearly upgrade: difference_immediately
    let prorationMode: "prorated_immediately" | "full_immediately" | "difference_immediately" = "prorated_immediately"
    
    if (planUpgrade || billingUpgrade) {
      if (profile.billing_interval === "yearly" && interval === "yearly") {
        prorationMode = "difference_immediately"
      } else if (profile.billing_interval === "monthly" && interval === "monthly") {
        prorationMode = "full_immediately"
      } else if (profile.billing_interval === "monthly" && interval === "yearly") {
        // Any monthly → yearly: charge full yearly plan immediately
        prorationMode = "full_immediately"
      } else {
        prorationMode = "prorated_immediately"
      }
    } else if (planDowngrade) {
      // Downgrades - wait for next billing cycle
      // For yearly plans, downgrade happens at end of yearly cycle
      prorationMode = "prorated_immediately"
    } else if (profile.subscription_type === planId && profile.billing_interval !== interval) {
      // Same plan, different interval
      if (profile.billing_interval === "monthly" && interval === "yearly") {
        // Monthly to yearly: charge immediately
        prorationMode = "prorated_immediately"
      } else {
        // Yearly to monthly: wait for next billing cycle
        prorationMode = "prorated_immediately"
      }
    }

    // Change subscription plan using Dodo Payments API
    try {
      const isTestMode = isDodoTestMode()
      const baseUrl = isTestMode 
        ? "https://test.dodopayments.com" 
        : "https://live.dodopayments.com"

      // For upgrades (immediate charge), prevent plan change if payment fails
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

      // Dodo Payments Change Plan API may return empty body (HTTP 200)
      let data: any = {}
      try {
        if (errorText && errorText.trim()) {
          data = JSON.parse(errorText)
        }
      } catch {
        data = { success: true }
      }
      console.log("Plan changed successfully, response:", data)

      // Update database immediately (webhook will also update, but this provides immediate feedback)
      // Note: For starter plan, we need to check if trial should be applied
      // If user has ever had a paid subscription, don't set trial_end_date
      const { data: fullProfile } = await adminSupabase
        .from("user_profiles")
        .select("has_ever_had_paid_subscription")
        .eq("user_id", user.id)
        .single()

      // For upgrades: update immediately and charge immediately
      // For downgrades: keep current plan, mark for downgrade at next cycle
      const updateData: any = {
        has_ever_had_paid_subscription: true, // Mark that they've had a paid subscription
        last_plan_change_at: new Date().toISOString(), // Track when plan was changed
      }

      // Simple rules:
      // - Monthly upgrade to monthly: switch immediately, charge immediately
      // - Monthly upgrade to yearly: switch immediately, charge immediately
      // - Monthly downgrade to monthly: keep current plan, schedule for next billing cycle
      // - Yearly upgrade to yearly: switch immediately, charge difference immediately
      // - Yearly downgrade (to yearly or monthly): keep current plan, schedule for yearly cycle end
      // - Monthly to yearly (same plan): switch immediately, charge immediately
      // - Yearly to monthly (same plan): keep current plan, schedule for yearly cycle end
      
      if (planUpgrade || billingUpgrade) {
        // All upgrades: switch immediately, charge immediately
        // For yearly-to-yearly: uses difference_immediately mode (charges only difference for remaining time)
        updateData.subscription_type = planId
        updateData.current_plan_id = planId // Update current_plan_id immediately for upgrades
        updateData.billing_interval = interval
        updateData.pending_downgrade_to = null
        updateData.pending_downgrade_interval = null
        updateData.pending_billing_interval = null
        updateData.last_plan_change_at = new Date().toISOString()
      } else if (planDowngrade) {
        // All downgrades: keep current plan, schedule for next billing cycle
        // Don't update subscription_type or current_plan_id yet - keep current plan
        // Set pending_downgrade_to so webhook knows to schedule the downgrade
        updateData.pending_downgrade_to = planId
        updateData.pending_downgrade_interval = interval
        // Keep current subscription_type, current_plan_id, and billing_interval
      } else if (profile.subscription_type === planId && profile.billing_interval !== interval) {
        // Same plan, different interval
        if (profile.billing_interval === "monthly" && interval === "yearly") {
          // Monthly to yearly: switch immediately, charge immediately
          updateData.subscription_type = planId
          updateData.current_plan_id = planId
          updateData.billing_interval = interval
          updateData.pending_downgrade_to = null
          updateData.pending_downgrade_interval = null
          updateData.pending_billing_interval = null
        } else {
          // Yearly to monthly: keep current plan, schedule for yearly cycle end
          updateData.pending_billing_interval = interval
          // Keep current subscription_type, current_plan_id, and billing_interval
        }
      } else {
        // Fallback: update immediately (shouldn't happen, but safety net)
        updateData.subscription_type = planId
        updateData.current_plan_id = planId
        updateData.billing_interval = interval
        updateData.pending_downgrade_to = null
        updateData.pending_downgrade_interval = null
        updateData.pending_billing_interval = null
      }

      // Only set trial_end_date for starter plan if user has never had a paid subscription
      if (planId === "starter" && !fullProfile?.has_ever_had_paid_subscription) {
        // Set trial end date to 7 days from now
        const trialEnd = new Date()
        trialEnd.setDate(trialEnd.getDate() + 7)
        updateData.trial_end_date = trialEnd.toISOString()
      } else {
        // Clear trial_end_date for all non-starter plans or if user has had paid subscription
        // This ensures Growth and Business never show trial badges
        updateData.trial_end_date = null
      }
      
      // Force clear trial_end_date for Growth and Business to prevent any confusion
      if (planId === "growth" || planId === "business") {
        updateData.trial_end_date = null
      }

      await adminSupabase
        .from("user_profiles")
        .update(updateData)
        .eq("user_id", user.id)

      // Admin-only notification: plan change or scheduled downgrade
      const planNames: Record<string, string> = { starter: "Starter", growth: "Growth", business: "Business" }
      const fromLabel = `${planNames[profile.subscription_type] || profile.subscription_type} (${profile.billing_interval})`
      const toLabel = `${planNames[planId] || planId} (${interval})`
      let notifTitle: string
      let notifDescription: string
      try {
        const { data: userData } = await adminSupabase.auth.admin.getUserById(user.id)
        const email = userData?.user?.email || user.id
        if (planUpgrade || billingUpgrade || (profile.subscription_type === planId && profile.billing_interval === "monthly" && interval === "yearly")) {
          notifTitle = `User upgraded: ${fromLabel} → ${toLabel}`
          notifDescription = `User ${email} upgraded plan.`
        } else if (planDowngrade || (profile.subscription_type === planId && profile.billing_interval === "yearly" && interval === "monthly")) {
          notifTitle = `Scheduled downgrade: ${fromLabel} → ${toLabel}`
          notifDescription = `User ${email} scheduled plan change at end of billing cycle.`
        } else {
          notifTitle = ""
          notifDescription = ""
        }
        if (notifTitle) {
          await adminSupabase.from("notifications").insert({
            type: "plan_change",
            title: notifTitle,
            description: notifDescription,
            read: false,
          })
        }
      } catch (notifErr) {
        console.error("Failed to create plan_change notification:", notifErr)
      }

      return NextResponse.json({
        success: true,
        message: "Plan changed successfully",
        subscription: {
          id: profile.dodo_subscription_id,
          planId,
          interval,
        },
      })
    } catch (error: any) {
      console.error("Error changing plan:", error)
      return NextResponse.json(
        { error: error.message || "Failed to change plan" },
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
