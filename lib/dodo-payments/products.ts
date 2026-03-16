import type { PlanId, BillingInterval } from "@/lib/subscription/plans"

// Server-only env vars. Do NOT use NEXT_PUBLIC_* here — they get inlined at build time
// and can leak .env.local values into production. On Vercel set DODO_PRODUCT_* (no NEXT_PUBLIC_).
function getProductIdMap(): Record<string, string> {
  return {
    "early_adopter_monthly": process.env.DODO_PRODUCT_EARLY_ADOPTER_MONTHLY ?? "",
    "early_adopter_yearly": process.env.DODO_PRODUCT_EARLY_ADOPTER_YEARLY ?? "",
    "starter_monthly": process.env.DODO_PRODUCT_STARTER_MONTHLY ?? "",
    "starter_yearly": process.env.DODO_PRODUCT_STARTER_YEARLY ?? "",
    "growth_monthly": process.env.DODO_PRODUCT_GROWTH_MONTHLY ?? "",
    "growth_yearly": process.env.DODO_PRODUCT_GROWTH_YEARLY ?? "",
    "business_monthly": process.env.DODO_PRODUCT_BUSINESS_MONTHLY ?? "",
    "business_yearly": process.env.DODO_PRODUCT_BUSINESS_YEARLY ?? "",
  }
}

/**
 * Map plan ID and billing interval to Dodo Payments product ID.
 * Uses server env vars at runtime so production (Vercel) uses live product IDs.
 */
export function getDodoProductId(planId: PlanId, interval: BillingInterval): string {
  const productMap = getProductIdMap()
  const key = `${planId}_${interval}`
  const productId = productMap[key]

  if (!productId) {
    throw new Error(`No Dodo product ID found for plan: ${planId}, interval: ${interval}`)
  }

  return productId
}

/**
 * Map Dodo product ID back to plan id and interval. Used by webhook, success, subscription status.
 */
export function getPlanFromProductId(
  productId: string
): { planId: PlanId; interval: BillingInterval } | null {
  const productMap = getProductIdMap()
  const entries = Object.entries(productMap) as [string, string][]
  for (const [key, id] of entries) {
    if (id && id === productId) {
      const parts = key.split("_")
      const interval = parts.pop() as BillingInterval
      const planId = parts.join("_") as PlanId
      return { planId, interval }
    }
  }
  return null
}
