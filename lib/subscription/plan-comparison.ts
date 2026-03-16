import type { PlanId } from "./plans"
import { PLANS } from "./plans"

/**
 * Plan hierarchy: early_adopter < starter < growth < business
 */
const PLAN_HIERARCHY: Record<PlanId, number> = {
  early_adopter: 0,
  starter: 1,
  growth: 2,
  business: 3,
}

/**
 * Determine if changing from one plan to another is an upgrade or downgrade
 */
export function isUpgrade(fromPlan: PlanId, toPlan: PlanId): boolean {
  return PLAN_HIERARCHY[toPlan] > PLAN_HIERARCHY[fromPlan]
}

/**
 * Determine if changing from one plan to another is a downgrade
 */
export function isDowngrade(fromPlan: PlanId, toPlan: PlanId): boolean {
  return PLAN_HIERARCHY[toPlan] < PLAN_HIERARCHY[fromPlan]
}

/**
 * Calculate if changing billing interval with plan change is an upgrade
 * Monthly Growth -> Yearly Business = upgrade (plan upgrade)
 * Monthly Growth -> Yearly Growth = same plan (billing change)
 * Monthly Business -> Yearly Starter = downgrade (plan downgrade)
 */
export function isBillingIntervalUpgrade(
  fromPlan: PlanId,
  fromInterval: "monthly" | "yearly",
  toPlan: PlanId,
  toInterval: "monthly" | "yearly"
): boolean {
  // If plan changes, use plan hierarchy
  if (fromPlan !== toPlan) {
    return isUpgrade(fromPlan, toPlan)
  }
  
  // Same plan, different interval - monthly to yearly is not an "upgrade" in terms of immediate charge
  // It's a billing cycle change that happens at next cycle
  return false
}

/**
 * Get the effective date for a plan change based on upgrade/downgrade
 */
export function getPlanChangeEffectiveDate(
  isUpgrade: boolean,
  isDowngrade: boolean,
  nextBillingDate: string | null,
  billingInterval: "monthly" | "yearly" | null
): string {
  // Upgrades take effect immediately
  if (isUpgrade) {
    return new Date().toISOString()
  }
  
  // Downgrades take effect at next billing cycle
  if (isDowngrade && nextBillingDate) {
    return nextBillingDate
  }
  
  // Fallback: calculate from billing interval
  if (billingInterval) {
    const date = new Date()
    if (billingInterval === "monthly") {
      date.setMonth(date.getMonth() + 1)
    } else {
      date.setFullYear(date.getFullYear() + 1)
    }
    return date.toISOString()
  }
  
  // Default: 1 month from now
  const date = new Date()
  date.setMonth(date.getMonth() + 1)
  return date.toISOString()
}
