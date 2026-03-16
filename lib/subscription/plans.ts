export type PlanId = "early_adopter" | "starter" | "growth" | "business"
export type BillingInterval = "monthly" | "yearly"

export interface PlanLimits {
  // Find Websites limits
  websiteScansPerMonth: number
  websiteMaxLeadsPerScan: number
  websiteMaxLeadsPerMonth: number
  websiteMaxApiCallsPerScan: number
  
  // Find Clients limits
  clientScansPerMonth: number
  clientMaxLeadsPerScan: number
  clientMaxLeadsPerMonth: number
  clientMaxApiCallsPerScan: number
  
  // AI Insights limits
  aiInsightsPerMonth: number | "unlimited"
}

export interface Plan {
  id: PlanId
  name: string
  description: string
  monthlyPrice: number
  yearlyPrice: number
  features: string[]
  limits: PlanLimits
  badge?: string
}

export const PLANS: Record<PlanId, Plan> = {
  early_adopter: {
    id: "early_adopter",
    name: "Early Adopter",
    description: "Limited-time entry tier for early supporters. Lock in this price.",
    monthlyPrice: 10.99,
    yearlyPrice: 109.99,
    features: [
      "Up to 50 website leads",
      "Up to 40 client leads",
      "Up to 50 AI insights",
      "Email support",
    ],
    limits: {
      websiteScansPerMonth: 5,
      websiteMaxLeadsPerScan: 10,
      websiteMaxLeadsPerMonth: 50,
      websiteMaxApiCallsPerScan: 10,
      clientScansPerMonth: 4,
      clientMaxLeadsPerScan: 10,
      clientMaxLeadsPerMonth: 40,
      clientMaxApiCallsPerScan: 5,
      aiInsightsPerMonth: 50
    },
    badge: "Limited time"
  },
  starter: {
    id: "starter",
    name: "Starter",
    description: "For independent service providers building client acquisition",
    monthlyPrice: 29.99,
    yearlyPrice: 299.99, // ~2 months free
    features: [
      "Up to 150 website leads",
      "Up to 100 client leads",
      "Up to 100 AI insights",
      "Email support"
    ],
    limits: {
      websiteScansPerMonth: 15,
      websiteMaxLeadsPerScan: 10, // Max 10 for Starter
      websiteMaxLeadsPerMonth: 150,
      websiteMaxApiCallsPerScan: 10,
      clientScansPerMonth: 10,
      clientMaxLeadsPerScan: 10,
      clientMaxLeadsPerMonth: 100,
      clientMaxApiCallsPerScan: 5,
      aiInsightsPerMonth: 100
    }
  },
  growth: {
    id: "growth",
    name: "Growth",
    description: "For service providers running higher-volume client acquisition",
    monthlyPrice: 59.99,
    yearlyPrice: 599.99, // ~2 months free
    features: [
      "Up to 375 website leads",
      "Up to 200 client leads",
      "Up to 250 AI insights",
      "Advanced API usage",
      "Advanced AI",
      "Email support priority"
    ],
    limits: {
      websiteScansPerMonth: 25,
      websiteMaxLeadsPerScan: 15, // Max 15 for Growth (editable 10-15)
      websiteMaxLeadsPerMonth: 375,
      websiteMaxApiCallsPerScan: 15,
      clientScansPerMonth: 20,
      clientMaxLeadsPerScan: 10, // Always max 10 for client page
      clientMaxLeadsPerMonth: 200,
      clientMaxApiCallsPerScan: 8,
      aiInsightsPerMonth: 250
    },
    badge: "Best value"
  },
  business: {
    id: "business",
    name: "Business",
    description: "For agencies and teams scaling client acquisition",
    monthlyPrice: 99.99,
    yearlyPrice: 999.99, // ~2 months free
    features: [
      "Up to 750 website leads",
      "Up to 500 client leads",
      "Unlimited AI insights",
      "Newest AI models",
      "Advanced features",
      "Advanced App Customization",
      "Priority support"
    ],
    limits: {
      websiteScansPerMonth: 50,
      websiteMaxLeadsPerScan: 15,
      websiteMaxLeadsPerMonth: 750,
      websiteMaxApiCallsPerScan: 20,
      clientScansPerMonth: 50,
      clientMaxLeadsPerScan: 10,
      clientMaxLeadsPerMonth: 500,
      clientMaxApiCallsPerScan: 10,
      aiInsightsPerMonth: "unlimited"
    }
  }
}

// Trial limits (matches Starter plan limits but with only 2 scans)
export const TRIAL_LIMITS: PlanLimits = {
  websiteScansPerMonth: 2,
  websiteMaxLeadsPerScan: 10,
  websiteMaxLeadsPerMonth: 20, // 2 scans * 10 leads
  websiteMaxApiCallsPerScan: 10,
  clientScansPerMonth: 2,
  clientMaxLeadsPerScan: 10,
  clientMaxLeadsPerMonth: 20, // 2 scans * 10 leads
  clientMaxApiCallsPerScan: 5,
  aiInsightsPerMonth: 5
}

export function getPlanPrice(planId: PlanId, interval: BillingInterval): number {
  const plan = PLANS[planId]
  return interval === "monthly" ? plan.monthlyPrice : plan.yearlyPrice
}

/**
 * Display amount for revenue/affiliate: cap at plan price when Dodo sends a higher amount
 * (e.g. upgrade proration or multi-currency). Commission/revenue logic can still use raw amount_paid.
 */
export function getDisplayAmount(
  amountPaid: number,
  planId: string | null,
  billingInterval: string | null
): number {
  if (!planId || !billingInterval) return amountPaid
  const plan = PLANS[planId as PlanId]
  if (!plan) return amountPaid
  const planPrice = billingInterval === "monthly" ? plan.monthlyPrice : plan.yearlyPrice
  return amountPaid > planPrice ? planPrice : amountPaid
}
