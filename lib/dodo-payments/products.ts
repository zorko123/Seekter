import type { PlanId, BillingInterval } from "@/lib/subscription/plans"

/**
 * Map plan ID and billing interval to Dodo Payments product ID.
 * Starter has 7-day trial in Dodo; discount "subscription cycle limit" = 2 so first paid charge gets discount.
 */
export function getDodoProductId(planId: PlanId, interval: BillingInterval): string {
  const productMap: Record<string, string> = {
    "starter_monthly": process.env.NEXT_PUBLIC_DODO_PRODUCT_STARTER_MONTHLY || "",
    "starter_yearly": process.env.NEXT_PUBLIC_DODO_PRODUCT_STARTER_YEARLY || "",
    "growth_monthly": process.env.NEXT_PUBLIC_DODO_PRODUCT_GROWTH_MONTHLY || "",
    "growth_yearly": process.env.NEXT_PUBLIC_DODO_PRODUCT_GROWTH_YEARLY || "",
    "business_monthly": process.env.NEXT_PUBLIC_DODO_PRODUCT_BUSINESS_MONTHLY || "",
    "business_yearly": process.env.NEXT_PUBLIC_DODO_PRODUCT_BUSINESS_YEARLY || "",
  }

  const key = `${planId}_${interval}`
  const productId = productMap[key]

  if (!productId) {
    throw new Error(`No Dodo product ID found for plan: ${planId}, interval: ${interval}`)
  }

  return productId
}
