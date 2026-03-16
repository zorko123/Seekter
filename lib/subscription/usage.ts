import { PlanLimits, TRIAL_LIMITS, PLANS } from "./plans"

export type SubscriptionType = "trial" | "early_adopter" | "starter" | "growth" | "business"

export interface UsageLimits extends PlanLimits {
  subscriptionType: SubscriptionType
}

export function getUsageLimits(
  subscriptionType: SubscriptionType,
  trialEndDate: string | null = null
): UsageLimits {
  // Handle legacy "trial" type - treat as starter
  const actualType = subscriptionType === "trial" ? "starter" : subscriptionType
  
  // For Starter plan, check if still in trial period (3-day trial with credit card)
  // If trial_end_date exists and is in the future, apply trial limits (2/2 scans, 20/20 leads, 5 AI insights)
  if (actualType === "starter" && trialEndDate) {
    const trialEnd = new Date(trialEndDate)
    const now = new Date()
    
    // If still in trial period, apply trial limits
    if (trialEnd > now) {
      return {
        ...TRIAL_LIMITS,
        subscriptionType: "starter" // Keep as starter for display, but use trial limits
      }
    }
  }
  
  // After trial or no trial period, apply full plan limits
  const plan = PLANS[actualType]
  return {
    ...plan.limits,
    subscriptionType: actualType
  }
}

export function checkUsageLimit(
  currentUsage: number,
  limit: number | "unlimited" | typeof Infinity,
  type: "website_scans" | "website_leads" | "client_scans" | "client_leads" | "ai_insights"
): { allowed: boolean; remaining: number } {
  if (limit === "unlimited" || limit === Infinity) {
    return { allowed: true, remaining: Infinity }
  }
  
  const remaining = limit - currentUsage
  return {
    allowed: remaining > 0,
    remaining: Math.max(0, remaining)
  }
}
