import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { PLANS } from "@/lib/subscription/plans"

export async function GET(request: NextRequest) {
  try {
    const supabase = createAdminClient()

    // Get all payments (actual revenue from payments table)
    const { data: payments, error: paymentsError } = await supabase
      .from("payments")
      .select("amount_paid, payment_date, payment_status")
      .eq("payment_status", "completed")
      .order("payment_date", { ascending: false })

    if (paymentsError) {
      console.error("Error fetching payments:", paymentsError)
      return NextResponse.json({ error: "Failed to fetch payments" }, { status: 500 })
    }

    // Get all user profiles with subscription info
    const { data: profiles, error: profilesError } = await supabase
      .from("user_profiles")
      .select("user_id, subscription_type, subscription_status, billing_interval, created_at, last_plan_change_at, has_ever_had_paid_subscription, trial_end_date")
      .order("created_at", { ascending: false })

    if (profilesError) {
      console.error("Error fetching user profiles:", profilesError)
      return NextResponse.json({ error: "Failed to fetch user profiles" }, { status: 500 })
    }

    // Get all leads generated from search (find-websites or find-clients pages)
    // Only count leads that have result_source set (meaning they came from search, not manually saved)
    // Excluding rejected ones - rejected leads are in rejected_leads table
    const { data: leads, error: leadsError } = await supabase
      .from("leads")
      .select("id, created_at, result_source")
      .not("result_source", "is", null) // Only leads from search (find-websites or find-clients)
      .order("created_at", { ascending: false })

    if (leadsError) {
      console.error("Error fetching leads:", leadsError)
      return NextResponse.json({ error: "Failed to fetch leads" }, { status: 500 })
    }

    const now = new Date()
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1)

    // Calculate total revenue from actual payments (all-time)
    // Only count payments that are NOT trial payments (trials are $0 until charged)
    let totalRevenue = 0
    let lastMonthRevenue = 0
    let thisMonthRevenue = 0

    payments?.forEach((payment) => {
      const paymentDate = new Date(payment.payment_date)
      const amount = parseFloat(payment.amount_paid.toString())

      // Only count payments with amount > 0 (exclude trial $0 payments)
      if (amount > 0) {
        totalRevenue += amount

        if (paymentDate >= thisMonth) {
          thisMonthRevenue += amount
        }

        if (paymentDate >= lastMonth && paymentDate < thisMonth) {
          lastMonthRevenue += amount
        }
      }
    })

    // Calculate MRR (Monthly Recurring Revenue) from active paid subscriptions only
    let mrr = 0
    profiles?.forEach((profile) => {
      if (profile.subscription_type !== "trial" &&
          profile.subscription_status === "active" &&
          profile.subscription_type &&
          profile.billing_interval &&
          profile.has_ever_had_paid_subscription) {
        const plan = PLANS[profile.subscription_type as keyof typeof PLANS]
        if (plan) {
          if (profile.billing_interval === "monthly") {
            mrr += plan.monthlyPrice
          } else if (profile.billing_interval === "yearly") {
            mrr += plan.yearlyPrice / 12
          }
        }
      }
    })

    // Calculate activation rate (trial to paid conversion)
    // Count users who started as trial and converted to paid
    let totalTrials = 0
    let activatedTrials = 0
    let lastMonthTrials = 0
    let lastMonthActivated = 0
    let thisMonthTrials = 0
    let thisMonthActivated = 0

    // Calculate active accounts (valid subscription, not trial)
    let activeAccounts = 0
    let lastMonthActiveAccounts = 0

    // Process each profile
    profiles?.forEach((profile) => {
      const profileCreatedAt = new Date(profile.created_at)
      const planChangeAt = profile.last_plan_change_at ? new Date(profile.last_plan_change_at) : profileCreatedAt
      
      // Count as trial-starter: currently on trial, or Starter plan and already paid (converted from trial), or legacy trial type
      const startedAsTrial =
        profile.trial_end_date !== null ||
        (profile.subscription_type === "starter" && profile.has_ever_had_paid_subscription) ||
        (profile.subscription_type === "trial" && !profile.has_ever_had_paid_subscription)
      
      if (startedAsTrial) {
        totalTrials++
        
        // Count trials created this month
        if (profileCreatedAt >= thisMonth) {
          thisMonthTrials++
        }
        
        // Count trials created last month
        if (profileCreatedAt >= lastMonth && profileCreatedAt < thisMonth) {
          lastMonthTrials++
        }
        
        // Check if they converted to paid (has_ever_had_paid_subscription = true)
        if (profile.has_ever_had_paid_subscription) {
          activatedTrials++
          
          // Count activations this month (converted this month)
          if (planChangeAt >= thisMonth && profile.subscription_type !== "trial") {
            thisMonthActivated++
          }
          
          // Count activations last month
          if (planChangeAt >= lastMonth && planChangeAt < thisMonth && profile.subscription_type !== "trial") {
            lastMonthActivated++
          }
        }
      }

      // Count active accounts (valid subscription, not trial)
      if (profile.subscription_type !== "trial" && profile.subscription_status === "active") {
        activeAccounts++
      }

      // Count active accounts last month (for comparison)
      if (profile.subscription_type !== "trial" && 
          profile.subscription_status === "active" &&
          planChangeAt < thisMonth) {
        lastMonthActiveAccounts++
      }
    })

    // Calculate activation rate percentage
    const activationRate = totalTrials > 0 ? (activatedTrials / totalTrials) * 100 : 0
    const lastMonthActivationRate = lastMonthTrials > 0 ? (lastMonthActivated / lastMonthTrials) * 100 : 0
    const thisMonthActivationRate = thisMonthTrials > 0 ? (thisMonthActivated / thisMonthTrials) * 100 : 0

    // Calculate leads count (all-time, excluding rejected)
    const totalLeads = leads?.length || 0
    const lastMonthLeads = leads?.filter(lead => {
      const leadDate = new Date(lead.created_at)
      return leadDate >= lastMonth && leadDate < thisMonth
    }).length || 0
    const thisMonthLeads = leads?.filter(lead => {
      const leadDate = new Date(lead.created_at)
      return leadDate >= thisMonth
    }).length || 0

    // Calculate percentage changes
    const revenueChange = lastMonthRevenue > 0 
      ? ((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100 
      : 0
    
    const activationRateChange = lastMonthActivationRate > 0
      ? ((thisMonthActivationRate - lastMonthActivationRate) / lastMonthActivationRate) * 100
      : (thisMonthActivationRate > 0 ? 100 : 0) // If we have activations this month but none last month, it's 100% increase

    const activeAccountsChange = lastMonthActiveAccounts > 0
      ? ((activeAccounts - lastMonthActiveAccounts) / lastMonthActiveAccounts) * 100
      : 0

    const leadsChange = lastMonthLeads > 0
      ? ((thisMonthLeads - lastMonthLeads) / lastMonthLeads) * 100
      : 0

    return NextResponse.json({
      totalRevenue: {
        value: totalRevenue,
        mrr: mrr,
        change: revenueChange,
        changeType: revenueChange >= 0 ? "increase" : "decrease"
      },
      activationRate: {
        value: activationRate,
        change: activationRateChange,
        changeType: activationRateChange >= 0 ? "increase" : "decrease"
      },
      activeAccounts: {
        value: activeAccounts,
        change: activeAccountsChange,
        changeType: activeAccountsChange >= 0 ? "increase" : "decrease"
      },
      totalLeads: {
        value: totalLeads,
        change: leadsChange,
        changeType: leadsChange >= 0 ? "increase" : "decrease"
      }
    })
  } catch (error) {
    console.error("Error in dashboard overview:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
