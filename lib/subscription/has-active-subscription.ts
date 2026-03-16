import { createServerClient } from "@/lib/supabase/server"
import { dodoPayments } from "@/lib/dodo-payments/client"

/**
 * Check if user has an active subscription (including cancelled subscriptions that are still within their billing period)
 * Returns true if:
 * - User is admin
 * - User has a paid subscription (starter, growth, business) that is still active
 * - User has a cancelled subscription but it's still within the current billing period
 * Returns false if:
 * - Subscription is expired
 * - Subscription is cancelled and billing period has ended
 * - Subscription is past_due (failed payment)
 */
export async function hasActiveSubscription(userId: string): Promise<boolean> {
  const supabase = await createServerClient()
  
  // Get user profile
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("is_admin, subscription_type, subscription_status, dodo_subscription_id, dodo_customer_id, billing_interval, usage_reset_date, trial_end_date, cancellation_scheduled_at")
    .eq("user_id", userId)
    .single()

  if (!profile) {
    return false
  }

  // Admins always have access
  if (profile.is_admin) {
    return true
  }

  // CRITICAL: All users must have a payment method (dodo_subscription_id) to access the app
  // No free trials without credit card - users must go through checkout first
  if (!profile.dodo_subscription_id) {
    return false
  }

  // Scheduled for cancellation = same as active until period end (trial or paid).
  // We represent this as subscription_status = \"active\" + cancellation_scheduled_at set.
  if (
    profile.dodo_subscription_id &&
    profile.subscription_status === "active" &&
    profile.cancellation_scheduled_at
  ) {
    return true
  }

  // Check subscription status from database first (faster, no API call)
  // Active subscription means status is "active" and has a subscription ID (Dodo Payments)
  // This includes paid subscriptions that are in trial period (they have payment method on file)
  // Return true immediately for active subscriptions - no need to check Dodo API
  if (profile.subscription_status === "active" && profile.dodo_subscription_id) {
    return true
  }

  // For cancelled subscriptions, check if we're still within the billing period
  // Only block access AFTER the billing period has ended
  if (profile.subscription_status === "cancelled" && profile.dodo_subscription_id) {
    // Try to get next_billing_date from Dodo Payments
    try {
      const dodoSubscription = await dodoPayments.subscriptions.retrieve(profile.dodo_subscription_id)
      const nextBillingDate = dodoSubscription.next_billing_date
      
      if (nextBillingDate) {
        // Use Dodo's next_billing_date as the period end
        const periodEnd = new Date(nextBillingDate)
        const now = new Date()
        // If period hasn't ended, subscription is still active (user paid for this period)
        return periodEnd > now
      }
    } catch (error) {
      console.warn("Could not fetch subscription from Dodo Payments:", error)
    }
    
    // Fallback: calculate from usage_reset_date + billing_interval
    if (profile.usage_reset_date && profile.billing_interval) {
      const resetDate = new Date(profile.usage_reset_date)
      const now = new Date()
      
      // Calculate period end based on billing interval
      let periodEnd: Date
      if (profile.billing_interval === "monthly") {
        periodEnd = new Date(resetDate)
        periodEnd.setMonth(periodEnd.getMonth() + 1)
      } else if (profile.billing_interval === "yearly") {
        periodEnd = new Date(resetDate)
        periodEnd.setFullYear(periodEnd.getFullYear() + 1)
      } else {
        return false
      }
      
      // If period hasn't ended, subscription is still active (user paid for this period)
      return periodEnd > now
    }
    
    return false
  }

  // For expired, on_hold, or past_due subscriptions, no access (billing period has ended or payment failed)
  if (profile.subscription_status === "expired" || profile.subscription_status === "on_hold" || profile.subscription_status === "past_due") {
    return false
  }

  // For pending subscriptions (being created), allow access
  if (profile.subscription_status === "pending") {
    return true
  }

  // All other cases = no active subscription
  return false
}
