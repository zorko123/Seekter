import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { getDisplayAmount } from "@/lib/subscription/plans"

export async function GET(request: NextRequest) {
  try {
    const supabase = createAdminClient()

    // Get recent subscribers: only paid (real revenue or upgrade from trial to paid)
    // Exclude subscription_type = 'trial' and only show rows with amount_paid > 0 from payments
    const { data: profiles, error: profilesError } = await supabase
      .from("user_profiles")
      .select("user_id, subscription_type, subscription_status, billing_interval, created_at, last_plan_change_at, dodo_subscription_id, trial_end_date, has_ever_had_paid_subscription")
      .neq("subscription_type", "trial")
      .eq("subscription_status", "active")
      .not("dodo_subscription_id", "is", null)
      .order("last_plan_change_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(15)

    if (profilesError) {
      console.error("Error fetching recent subscribers:", profilesError)
      return NextResponse.json({ error: "Failed to fetch recent subscribers" }, { status: 500 })
    }

    // Get user emails from auth.users
    const recentSubscribersRaw = await Promise.all(
      (profiles || []).map(async (profile) => {
        try {
          // Get user email
          const { data: userData, error: userError } = await supabase.auth.admin.getUserById(profile.user_id)
          
          if (userError || !userData?.user) {
            console.error(`Error fetching user ${profile.user_id}:`, userError)
            return {
              name: "Unknown User",
              email: "unknown@email.com",
              amount: 0,
              subscriptionType: profile.subscription_type,
              billingInterval: profile.billing_interval,
              subscribedAt: profile.last_plan_change_at || profile.created_at
            }
          }

          const email = userData.user.email || "unknown@email.com"
          
          // Get name from metadata or email
          const name = userData.user.user_metadata?.name || 
                       userData.user.user_metadata?.full_name ||
                       email.split("@")[0]

          // Only show users who have at least one completed payment with amount > 0 (actual revenue)
          const { data: payment } = await supabase
            .from("payments")
            .select("amount_paid, payment_date, plan_id, billing_interval, payment_type")
            .eq("user_id", profile.user_id)
            .eq("payment_status", "completed")
            .order("payment_date", { ascending: false })
            .limit(1)
            .maybeSingle()

          const amountPaid = payment?.amount_paid != null ? parseFloat(payment.amount_paid.toString()) : 0
          if (!payment || amountPaid <= 0) return null

          const planId = payment.plan_id ?? profile.subscription_type
          const billingInterval = payment.billing_interval ?? profile.billing_interval
          const displayAmount = getDisplayAmount(amountPaid, planId, billingInterval)
          const isUpgradeDifference = payment?.payment_type === "upgrade_difference"
          const amountLabel = isUpgradeDifference ? `+$${displayAmount.toFixed(2)}` : `$${displayAmount.toFixed(2)}`

          return {
            name,
            email,
            amount: displayAmount,
            amountLabel,
            isUpgradeDifference,
            subscriptionType: profile.subscription_type,
            billingInterval: profile.billing_interval,
            subscribedAt: profile.last_plan_change_at || profile.created_at
          }
        } catch (error) {
          console.error(`Error processing subscriber ${profile.user_id}:`, error)
          return {
            name: "Unknown User",
            email: "unknown@email.com",
            amount: 0,
            subscriptionType: profile.subscription_type,
            billingInterval: profile.billing_interval,
            subscribedAt: profile.last_plan_change_at || profile.created_at
          }
        }
      })
    )

    // Filter out null entries (trial users who haven't been charged) and limit to 5
    const recentSubscribers = recentSubscribersRaw
      .filter((s): s is NonNullable<typeof s> => s !== null)
      .slice(0, 5)

    return NextResponse.json({ subscribers: recentSubscribers })
  } catch (error) {
    console.error("Error in recent subscribers:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
