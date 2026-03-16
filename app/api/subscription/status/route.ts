import { NextRequest, NextResponse } from "next/server"
import { unstable_noStore } from "next/cache"
import { requireAuthServer } from "@/lib/auth/helpers"

export const dynamic = "force-dynamic"
import { getSubscriptionStatus } from "@/lib/subscription/check"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { PLANS } from "@/lib/subscription/plans"
import type { PlanId } from "@/lib/subscription/plans"
import { isUpgrade, isDowngrade, getPlanChangeEffectiveDate } from "@/lib/subscription/plan-comparison"
import { dodoPayments } from "@/lib/dodo-payments/client"
import { getPlanFromProductId } from "@/lib/dodo-payments/products"

export async function GET(request: NextRequest) {
  unstable_noStore()
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    
    // Get subscription status
    const status = await getSubscriptionStatus(userId)
    
    // Get current usage and admin status
    const { data: profile } = await supabase
      .from("user_profiles")
      .select("website_scans_used, website_leads_used, client_scans_used, client_leads_used, ai_insights_used, usage_reset_date, billing_interval, is_admin, subscription_status, subscription_type, has_ever_had_paid_subscription, trial_end_date, dodo_subscription_id, last_plan_change_at, pending_downgrade_to, pending_downgrade_interval, pending_billing_interval, pending_upgrade_to, pending_upgrade_interval, created_at, cancellation_scheduled_at")
      .eq("user_id", userId)
      .single()

    if (!profile) {
      return NextResponse.json(
        { error: "Profile not found" },
        { status: 404 }
      )
    }

    // One-time fix: if user has a paid plan and last_plan_change_at is set but usage wasn't reset (usage_reset_date older than plan change or null), reset now.
    const isPaidActive =
      profile.subscription_status === "active" &&
      (profile.subscription_type === "starter" || profile.subscription_type === "growth" || profile.subscription_type === "business")
    const planChangeAt = profile.last_plan_change_at ? new Date(profile.last_plan_change_at).getTime() : 0
    const resetAt = profile.usage_reset_date ? new Date(profile.usage_reset_date).getTime() : 0
    const usageNeverResetForUpgrade = isPaidActive && planChangeAt > 0 && (resetAt === 0 || resetAt < planChangeAt)
    if (usageNeverResetForUpgrade) {
      const admin = createAdminClient()
      const newResetDate = profile.last_plan_change_at || new Date().toISOString()
      await admin
        .from("user_profiles")
        .update({
          website_scans_used: 0,
          website_leads_used: 0,
          client_scans_used: 0,
          client_leads_used: 0,
          ai_insights_used: 0,
          usage_reset_date: newResetDate,
        })
        .eq("user_id", userId)
      // Use zeroed usage and new reset date for this response
      ;(profile as any).website_scans_used = 0
      ;(profile as any).website_leads_used = 0
      ;(profile as any).client_scans_used = 0
      ;(profile as any).client_leads_used = 0
      ;(profile as any).ai_insights_used = 0
      ;(profile as any).usage_reset_date = newResetDate
    }

    // For expired/cancelled only – scheduled_for_cancellation keeps access until period end
    const isExpiredOrInactive = profile.subscription_status === "expired" || profile.subscription_status === "cancelled"
    const usage = isExpiredOrInactive
      ? {
          websiteScans: 0,
          websiteLeads: 0,
          clientScans: 0,
          clientLeads: 0,
          aiInsights: 0,
          resetDate: null,
        }
      : {
          websiteScans: profile.website_scans_used || 0,
          websiteLeads: profile.website_leads_used || 0,
          clientScans: profile.client_scans_used || 0,
          clientLeads: profile.client_leads_used || 0,
          aiInsights: profile.ai_insights_used || 0,
          resetDate: null as string | null,
        }

    // Next usage reset = usage_reset_date + 1 month (same day; monthly and yearly both get monthly allowance)
    let resetDate = profile.usage_reset_date
    if (profile.usage_reset_date) {
      const d = new Date(profile.usage_reset_date)
      d.setMonth(d.getMonth() + 1)
      resetDate = d.toISOString()
    }

    // Get plan details (handle legacy "trial" type as starter)
    const actualPlanType = status.subscriptionType === "trial" ? "starter" : status.subscriptionType
    const planDetails = actualPlanType in PLANS
      ? PLANS[actualPlanType as PlanId]
      : null

    // Convert Infinity to null for JSON serialization (client will interpret null as unlimited)
    const serializeLimits = (limits: typeof status.limits) => {
      return {
        websiteScansPerMonth: limits.websiteScansPerMonth === Infinity ? null : limits.websiteScansPerMonth,
        websiteMaxLeadsPerScan: limits.websiteMaxLeadsPerScan === Infinity ? null : limits.websiteMaxLeadsPerScan,
        websiteMaxLeadsPerMonth: limits.websiteMaxLeadsPerMonth === Infinity ? null : limits.websiteMaxLeadsPerMonth,
        websiteMaxApiCallsPerScan: limits.websiteMaxApiCallsPerScan === Infinity ? null : limits.websiteMaxApiCallsPerScan,
        clientScansPerMonth: limits.clientScansPerMonth === Infinity ? null : limits.clientScansPerMonth,
        clientMaxLeadsPerScan: limits.clientMaxLeadsPerScan === Infinity ? null : limits.clientMaxLeadsPerScan,
        clientMaxLeadsPerMonth: limits.clientMaxLeadsPerMonth === Infinity ? null : limits.clientMaxLeadsPerMonth,
        clientMaxApiCallsPerScan: limits.clientMaxApiCallsPerScan === Infinity ? null : limits.clientMaxApiCallsPerScan,
        aiInsightsPerMonth: limits.aiInsightsPerMonth,
      }
    }

    // Try to get next_billing_date and detect plan changes from Dodo Payments if subscription exists
    let nextBillingDate: string | null = null
    let pendingPlanChange: { newPlanName: string; effectiveDate: string; isUpgrade: boolean; isDowngrade: boolean } | null = null
    
    if (profile.dodo_subscription_id) {
      try {
        const dodoSubscription = await dodoPayments.subscriptions.retrieve(profile.dodo_subscription_id)
        nextBillingDate = dodoSubscription.next_billing_date || null
        
        const currentPlanForCompare = (profile.subscription_type || status.subscriptionType) as PlanId
        // Pending upgrade (e.g. yearly→yearly scheduled at end of plan)
        if (profile.pending_upgrade_to && profile.pending_upgrade_interval && nextBillingDate) {
          const actuallyUpgrade = currentPlanForCompare && isUpgrade(currentPlanForCompare, profile.pending_upgrade_to as PlanId)
          if (actuallyUpgrade) {
            const upgradePlanDetails = PLANS[profile.pending_upgrade_to as PlanId]
            if (upgradePlanDetails) {
              pendingPlanChange = {
                newPlanName: upgradePlanDetails.name,
                effectiveDate: nextBillingDate,
                isUpgrade: true,
                isDowngrade: false,
              }
              console.log(`Pending upgrade detected: Will upgrade to ${profile.pending_upgrade_to} on ${nextBillingDate}`)
            }
          }
        }
        // Pending downgrade – only show when it's actually a downgrade from current plan
        if (!pendingPlanChange && profile.pending_downgrade_to && profile.pending_downgrade_interval && nextBillingDate) {
          const actuallyDowngrade = currentPlanForCompare && isDowngrade(currentPlanForCompare, profile.pending_downgrade_to as PlanId)
          if (actuallyDowngrade) {
            const downgradePlanDetails = PLANS[profile.pending_downgrade_to as PlanId]
            if (downgradePlanDetails) {
              pendingPlanChange = {
                newPlanName: downgradePlanDetails.name,
                effectiveDate: nextBillingDate,
                isUpgrade: false,
                isDowngrade: true,
              }
              console.log(`Pending downgrade detected: Will downgrade to ${profile.pending_downgrade_to} on ${nextBillingDate}`)
            }
          } else {
            // Stale: user upgraded, clear pending_downgrade so we don't show "Will downgrade"
            try {
              const adminSupabase = createAdminClient()
              await adminSupabase
                .from("user_profiles")
                .update({ pending_downgrade_to: null, pending_downgrade_interval: null })
                .eq("user_id", userId)
            } catch (_) {}
          }
        }
        // Check for pending billing interval change (same plan, different interval)
        else if (profile.pending_billing_interval && profile.pending_billing_interval !== profile.billing_interval && nextBillingDate) {
          const currentPlanDetails = PLANS[status.subscriptionType as PlanId]
          if (currentPlanDetails) {
            pendingPlanChange = {
              newPlanName: `${currentPlanDetails.name} (${profile.pending_billing_interval})`,
              effectiveDate: nextBillingDate,
              isUpgrade: false,
              isDowngrade: false,
            }
            console.log(`Pending billing interval change: Will change to ${profile.pending_billing_interval} on ${nextBillingDate}`)
          }
        }
        // Check if user recently changed plans (within last 48 hours) - ALWAYS show if changed
        else if (profile.last_plan_change_at) {
          const changeDate = new Date(profile.last_plan_change_at)
          const now = new Date()
          const hoursSinceChange = (now.getTime() - changeDate.getTime()) / (1000 * 60 * 60)
          
          // Show message if plan was changed within last 48 hours - ALWAYS show, no conditions
          if (hoursSinceChange < 48 && dodoSubscription.product_id) {
            const planInfo = getPlanFromProductId(dodoSubscription.product_id)
            if (planInfo) {
              const newPlanDetails = PLANS[planInfo.planId as keyof typeof PLANS]
              const currentPlan = status.subscriptionType as PlanId
              
              if (newPlanDetails && (currentPlan as string) !== "trial") {
                const planUpgrade = isUpgrade(currentPlan, planInfo.planId as PlanId)
                const planDowngrade = isDowngrade(currentPlan, planInfo.planId as PlanId)
                
                // Only show notification for actual downgrades (not stale pending_downgrade after an upgrade)
                const pendingIsRealDowngrade = profile.pending_downgrade_to
                  ? isDowngrade(currentPlan, profile.pending_downgrade_to as PlanId)
                  : false
                if (planDowngrade || pendingIsRealDowngrade) {
                  const effectiveDate = getPlanChangeEffectiveDate(
                    planUpgrade,
                    planDowngrade,
                    nextBillingDate,
                    profile.billing_interval as "monthly" | "yearly" | null
                  )
                  pendingPlanChange = {
                    newPlanName: newPlanDetails.name,
                    effectiveDate: effectiveDate,
                    isUpgrade: false,
                    isDowngrade: true,
                  }
                  console.log(`[PLAN CHANGE] Showing downgrade notification: Will downgrade to ${planInfo.planId} (${newPlanDetails.name}), hours: ${hoursSinceChange.toFixed(2)}, effectiveDate: ${effectiveDate}`)
                } else if (planUpgrade) {
                  // For upgrades: don't show notification, plan is already active
                  // The plan change is immediate, so no need to notify
                  console.log(`[PLAN CHANGE] Upgrade completed immediately, no notification needed: ${planInfo.planId} (${newPlanDetails.name})`)
                }
              } else {
                console.log(`[PLAN CHANGE] Skipping: newPlanDetails=${!!newPlanDetails}, currentPlan=${currentPlan}`)
              }
            } else {
              console.log(`[PLAN CHANGE] No planInfo found for product_id: ${dodoSubscription.product_id}`)
            }
          } else {
            console.log(`[PLAN CHANGE] Too old: hoursSinceChange=${hoursSinceChange.toFixed(2)}, product_id=${dodoSubscription.product_id}`)
          }
        }
        // Fallback: Check if plan in Dodo differs from DB
        else if (dodoSubscription.product_id && nextBillingDate) {
          const planInfo = getPlanFromProductId(dodoSubscription.product_id)
          if (planInfo && planInfo.planId !== status.subscriptionType && status.subscriptionType !== "trial") {
            const newPlanDetails = PLANS[planInfo.planId as keyof typeof PLANS]
            const currentPlan = status.subscriptionType as PlanId
            const planUpgrade = isUpgrade(currentPlan, planInfo.planId as PlanId)
            const planDowngrade = isDowngrade(currentPlan, planInfo.planId as PlanId)
            
            if (newPlanDetails) {
              const effectiveDate = getPlanChangeEffectiveDate(
                planUpgrade,
                planDowngrade,
                nextBillingDate,
                profile.billing_interval as "monthly" | "yearly" | null
              )
              
              pendingPlanChange = {
                newPlanName: newPlanDetails.name,
                effectiveDate: effectiveDate,
                isUpgrade: planUpgrade,
                isDowngrade: planDowngrade,
              }
              console.log(`Plan mismatch detected: DB has ${status.subscriptionType}, Dodo has ${planInfo.planId}`)
            }
          }
        }
      } catch (error) {
        // If we can't fetch, continue without next_billing_date
        console.warn("Could not fetch subscription details from Dodo Payments:", error)
      }
    }

    const hasNoSubscription = !profile.dodo_subscription_id

    console.log(`[SUBSCRIPTION STATUS API] Profile data:`, {
      dodo_subscription_id: profile.dodo_subscription_id ? "exists" : "null",
      subscription_type: profile.subscription_type || "null",
      subscription_status: profile.subscription_status || "null",
      has_ever_had_paid_subscription: profile.has_ever_had_paid_subscription ?? "null",
      trial_end_date: profile.trial_end_date ? "set" : "null",
      hasNoSubscription,
      status_subscriptionType: status.subscriptionType,
      isTrialActive: status.isTrialActive,
    })

    // CRITICAL FIX: If subscription_type is set in profile, use it even if status.subscriptionType is null
    // This handles race conditions where the database was updated but getSubscriptionStatus hasn't refreshed
    let finalSubscriptionType = status.subscriptionType
    if (!finalSubscriptionType && profile.subscription_type) {
      console.log(`[SUBSCRIPTION STATUS API] Using subscription_type from profile: ${profile.subscription_type}`)
      finalSubscriptionType = profile.subscription_type as any
    }

    const response = {
      subscription: {
        type: hasNoSubscription ? null : finalSubscriptionType,
        status: status.subscriptionStatus,
        trialEndDate: status.trialEndDate,
        isTrialActive: status.isTrialActive,
        isTrialExpired: status.isTrialExpired,
        planName: hasNoSubscription 
          ? null 
          : finalSubscriptionType === "early_adopter"
            ? "Early Adopter"
            : finalSubscriptionType === "starter"
            ? (status.isTrialActive ? "Starter (Trial)" : "Starter")
            : planDetails?.name || (finalSubscriptionType ? finalSubscriptionType.charAt(0).toUpperCase() + finalSubscriptionType.slice(1) : "Unknown"),
        billingInterval: profile.billing_interval || null,
        isAdmin: profile.is_admin || false,
        hasEverHadPaid: profile.has_ever_had_paid_subscription || false,
        nextBillingDate: nextBillingDate,
        pendingPlanChange: pendingPlanChange,
        pendingDowngradeTo: profile.pending_downgrade_to || null,
        pendingDowngradeInterval: profile.pending_downgrade_interval || null,
        isNewUser: profile.created_at ? (new Date().getTime() - new Date(profile.created_at).getTime()) < 24 * 60 * 60 * 1000 : false,
        cancellationScheduledAt: profile.cancellation_scheduled_at ?? null,
      },
      limits: serializeLimits(status.limits),
      usage,
    }
    
    // Always log if we have a pending plan change
    if (pendingPlanChange) {
      console.log(`[SUBSCRIPTION STATUS] Returning pendingPlanChange:`, JSON.stringify(pendingPlanChange, null, 2))
    } else if (profile.last_plan_change_at) {
      const changeDate = new Date(profile.last_plan_change_at)
      const now = new Date()
      const hoursSinceChange = (now.getTime() - changeDate.getTime()) / (1000 * 60 * 60)
      console.log(`[SUBSCRIPTION STATUS] last_plan_change_at exists but no pendingPlanChange. Hours since change: ${hoursSinceChange.toFixed(2)}, current plan: ${status.subscriptionType}`)
    }
    
    return NextResponse.json(response, {
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
      },
    })
  } catch (error: any) {
    console.error("Error fetching subscription status:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch subscription status" },
      { status: 500 }
    )
  }
}
