import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { getUsageLimits, type SubscriptionType } from "./usage"
import { checkUsageLimit } from "./usage"

export interface SubscriptionStatus {
  subscriptionType: SubscriptionType
  subscriptionStatus: "active" | "expired" | "cancelled" | "past_due" | "scheduled_for_cancellation"
  trialEndDate: string | null
  isTrialActive: boolean
  isTrialExpired: boolean
  limits: ReturnType<typeof getUsageLimits>
}

export async function getSubscriptionStatus(userId: string): Promise<SubscriptionStatus> {
  const supabase = await createServerClient()
  
  const { data: userProfile, error } = await supabase
    .from("user_profiles")
    .select("subscription_type, subscription_status, trial_end_date, has_ever_had_paid_subscription, is_admin, website_scans_used, website_leads_used, client_scans_used, client_leads_used, ai_insights_used, dodo_subscription_id, cancellation_scheduled_at")
    .eq("user_id", userId)
    .single()

  if (error || !userProfile) {
    throw new Error("Failed to fetch subscription status")
  }

  console.log(`[getSubscriptionStatus] User profile data:`, {
    subscription_type: userProfile.subscription_type,
    subscription_status: userProfile.subscription_status,
    dodo_subscription_id: userProfile.dodo_subscription_id ? "exists" : "null",
  })

  // No subscription = no Dodo subscription and no plan type set (new users have subscription_status 'active' by default but no type/id)
  // Admins always get unlimited limits even without a subscription
  if (!userProfile.dodo_subscription_id && !userProfile.subscription_type) {
    const isAdmin = userProfile.is_admin || false
    if (isAdmin) {
      console.log(`[getSubscriptionStatus] Admin with no subscription - returning unlimited limits`)
      return {
        subscriptionType: "business" as SubscriptionType,
        subscriptionStatus: "active" as const,
        trialEndDate: null,
        isTrialActive: false,
        isTrialExpired: false,
        limits: {
          websiteScansPerMonth: Infinity,
          websiteMaxLeadsPerScan: Infinity,
          websiteMaxLeadsPerMonth: Infinity,
          websiteMaxApiCallsPerScan: Infinity,
          clientScansPerMonth: Infinity,
          clientMaxLeadsPerScan: Infinity,
          clientMaxLeadsPerMonth: Infinity,
          clientMaxApiCallsPerScan: Infinity,
          aiInsightsPerMonth: "unlimited" as const,
          subscriptionType: "business" as SubscriptionType,
        },
      }
    }
    console.log(`[getSubscriptionStatus] User has no subscription - returning null type`)
    return {
      subscriptionType: null as any, // Will be handled as "no subscription"
      subscriptionStatus: "active" as const,
      trialEndDate: null,
      isTrialActive: false,
      isTrialExpired: false,
      limits: {
        websiteScansPerMonth: 0,
        websiteMaxLeadsPerScan: 0,
        websiteMaxLeadsPerMonth: 0,
        websiteMaxApiCallsPerScan: 0,
        clientScansPerMonth: 0,
        clientMaxLeadsPerScan: 0,
        clientMaxLeadsPerMonth: 0,
        clientMaxApiCallsPerScan: 0,
        aiInsightsPerMonth: 0,
        subscriptionType: "trial" as SubscriptionType,
      },
    }
  }

  // All users must have a subscription (starter, growth, or business) - no free "trial" type
  // If subscription_type is set, use it (even if dodo_subscription_id is missing - might be race condition)
  // Default to "starter" only if subscription_type is null AND we have dodo_subscription_id
  let rawSubscriptionType: string
  if (userProfile.subscription_type) {
    // User has subscription_type set - use it
    rawSubscriptionType = userProfile.subscription_type
    console.log(`[getSubscriptionStatus] Using subscription_type from profile: ${rawSubscriptionType}`)
  } else if (userProfile.dodo_subscription_id) {
    // User has dodo_subscription_id but no subscription_type - default to starter
    rawSubscriptionType = "starter"
    console.log(`[getSubscriptionStatus] Has dodo_subscription_id but no subscription_type - defaulting to starter`)
  } else {
    // No subscription at all
    rawSubscriptionType = "starter" // Fallback, but this shouldn't happen
    console.log(`[getSubscriptionStatus] WARNING: No subscription_type and no dodo_subscription_id`)
  }
  
  const subscriptionType = (rawSubscriptionType === "trial" ? "starter" : rawSubscriptionType) as SubscriptionType
  let subscriptionStatus = (userProfile.subscription_status || "active") as SubscriptionStatus["subscriptionStatus"]
  // Represent \"scheduled for cancellation\" as active + cancellation_scheduled_at set
  if (
    subscriptionStatus === "active" &&
    userProfile.cancellation_scheduled_at
  ) {
    subscriptionStatus = "scheduled_for_cancellation"
  }
  const hasEverHadPaid = !!userProfile.has_ever_had_paid_subscription
  // Once they've paid, never show trial (so upgrade-from-trial and webhook both reflect correctly)
  const trialEndDate =
    subscriptionType === "starter" && hasEverHadPaid ? null : userProfile.trial_end_date
  const isAdmin = userProfile.is_admin || false

  console.log(`[getSubscriptionStatus] Final subscription type: ${subscriptionType}, status: ${subscriptionStatus}`)

  const isTrialExpired = subscriptionType === "starter" && trialEndDate
    ? new Date(trialEndDate) < new Date()
    : false

  const isTrialActive =
    subscriptionType === "starter" && trialEndDate ? new Date(trialEndDate) > new Date() : false

  // Cancelled/expired = no usage. Scheduled_for_cancellation keeps full/trial access until period end.
  const zeroLimits = {
    websiteScansPerMonth: 0,
    websiteMaxLeadsPerScan: 0,
    websiteMaxLeadsPerMonth: 0,
    websiteMaxApiCallsPerScan: 0,
    clientScansPerMonth: 0,
    clientMaxLeadsPerScan: 0,
    clientMaxLeadsPerMonth: 0,
    clientMaxApiCallsPerScan: 0,
    aiInsightsPerMonth: 0 as const,
    subscriptionType,
  }
  const limits =
    subscriptionStatus === "cancelled" || subscriptionStatus === "expired"
      ? zeroLimits
      : isAdmin
        ? {
            websiteScansPerMonth: Infinity,
            websiteMaxLeadsPerScan: Infinity,
            websiteMaxLeadsPerMonth: Infinity,
            websiteMaxApiCallsPerScan: Infinity,
            clientScansPerMonth: Infinity,
            clientMaxLeadsPerScan: Infinity,
            clientMaxLeadsPerMonth: Infinity,
            clientMaxApiCallsPerScan: Infinity,
            aiInsightsPerMonth: "unlimited" as const,
            subscriptionType: "business" as SubscriptionType,
          }
        : getUsageLimits(subscriptionType, trialEndDate)

  return {
    subscriptionType,
    subscriptionStatus,
    trialEndDate,
    isTrialActive,
    isTrialExpired,
    limits,
  }
}

export async function checkCanPerformAction(
  userId: string,
  action: "website_scan" | "website_lead" | "client_scan" | "client_lead" | "ai_insight"
): Promise<{ allowed: boolean; reason?: string; remaining?: number }> {
  const supabase = await createServerClient()
  
  // Get user profile with admin status and usage data in one query
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("is_admin, website_scans_used, website_leads_used, client_scans_used, client_leads_used, ai_insights_used, usage_reset_date")
    .eq("user_id", userId)
    .single()

  if (!profile) {
    return { allowed: false, reason: "Failed to fetch user profile" }
  }

  // Check if user is admin first
  if (profile.is_admin) {
    // Admins have unlimited access
    return { allowed: true, remaining: Infinity }
  }

  const status = await getSubscriptionStatus(userId)

  // Check if subscription is active (including scheduled_for_cancellation – they keep access until period end)
  if (status.subscriptionStatus !== "active" && status.subscriptionStatus !== "scheduled_for_cancellation") {
    return {
      allowed: false,
      reason: status.isTrialExpired 
        ? "Your free trial has expired. Please upgrade to continue."
        : "Your subscription is not active. Please update your payment method."
    }
  }

  // Trial: fixed pool for the whole trial, no reset. Paid: usage resets on billing date (they get charged = usage reset).
  // Paid users: next reset = usage_reset_date + 1 month (same day; monthly and yearly plans both get monthly allowance).
  if (!status.isTrialActive && profile.usage_reset_date) {
    const now = new Date()
    const periodStart = new Date(profile.usage_reset_date)
    const nextReset = new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, periodStart.getDate(), periodStart.getHours(), periodStart.getMinutes(), periodStart.getSeconds())
    if (now >= nextReset) {
      const admin = createAdminClient()
      await admin
        .from("user_profiles")
        .update({
          website_scans_used: 0,
          website_leads_used: 0,
          client_scans_used: 0,
          client_leads_used: 0,
          ai_insights_used: 0,
          usage_reset_date: nextReset.toISOString(),
        })
        .eq("user_id", userId)

      profile.website_scans_used = 0
      profile.website_leads_used = 0
      profile.client_scans_used = 0
      profile.client_leads_used = 0
      profile.ai_insights_used = 0
    }
  }

  const upgradeCta = " Upgrade your plan for more usage."
  // Check specific limits
  switch (action) {
    case "website_scan": {
      const limit = status.limits.websiteScansPerMonth
      const check = checkUsageLimit(profile.website_scans_used, limit, "website_scans")
      return {
        allowed: check.allowed,
        reason: check.allowed || limit === Infinity ? undefined : `You've used all your website scans for this month.${upgradeCta}`,
        remaining: check.remaining
      }
    }
    case "website_lead": {
      const limit = status.limits.websiteMaxLeadsPerMonth
      const check = checkUsageLimit(profile.website_leads_used, limit, "website_leads")
      return {
        allowed: check.allowed,
        reason: check.allowed || limit === Infinity ? undefined : `You've used all your website leads for this month.${upgradeCta}`,
        remaining: check.remaining
      }
    }
    case "client_scan": {
      const limit = status.limits.clientScansPerMonth
      const check = checkUsageLimit(profile.client_scans_used, limit, "client_scans")
      return {
        allowed: check.allowed,
        reason: check.allowed || limit === Infinity ? undefined : `You've used all your client scans for this month.${upgradeCta}`,
        remaining: check.remaining
      }
    }
    case "client_lead": {
      const limit = status.limits.clientMaxLeadsPerMonth
      const check = checkUsageLimit(profile.client_leads_used, limit, "client_leads")
      return {
        allowed: check.allowed,
        reason: check.allowed || limit === Infinity ? undefined : `You've used all your client leads for this month.${upgradeCta}`,
        remaining: check.remaining
      }
    }
    case "ai_insight": {
      const limit = status.limits.aiInsightsPerMonth
      const check = checkUsageLimit(profile.ai_insights_used, limit, "ai_insights")
      return {
        allowed: check.allowed,
        reason: check.allowed || limit === "unlimited" || limit === Infinity ? undefined : `You've used all your AI insights for this month.${upgradeCta}`,
        remaining: check.remaining
      }
    }
  }
}
