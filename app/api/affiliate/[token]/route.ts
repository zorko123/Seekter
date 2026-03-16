import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { getDisplayAmount } from "@/lib/subscription/plans"

// Helper function to calculate commission based on progressive tiered structure
function calculateProgressiveCommission(
  amount: number,
  tier1Rate: number,
  tier2Rate: number | null, // Additional % per tier (e.g., 5% means 20% -> 25% -> 30%)
  tier1Threshold: number,
  activeUserIndex: number // Index of this user in the list of ACTIVE subscribers (0-based)
): number {
  if (!tier2Rate) {
    return amount * (tier1Rate / 100)
  }

  // Calculate which tier this user is in
  const tierNumber = Math.floor(activeUserIndex / tier1Threshold) + 1
  const commissionRate = tier1Rate + (tierNumber - 1) * tier2Rate

  return amount * (commissionRate / 100)
}

// GET - Get affiliate stats by tracking slug
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params // Await params in Next.js 15
    const supabase = createAdminClient()

    // Debug: Log the token we're searching for
    console.log(`Searching for affiliate with tracking_slug: "${token}"`)

    // Find affiliate by tracking slug
    // Note: Admin client should bypass RLS, but let's try without is_active filter first
    const { data: affiliate, error: affiliateError } = await supabase
      .from("affiliates")
      .select("*")
      .eq("tracking_slug", token)
      .eq("is_active", true)
      .maybeSingle() // Use maybeSingle() instead of single() to handle 0 rows gracefully

    if (affiliateError) {
      console.error("Error fetching affiliate:", affiliateError)
      return NextResponse.json(
        { error: "Affiliate tracking link not found" },
        { status: 404 }
      )
    }

    if (!affiliate) {
      console.error(`Affiliate not found for slug: "${token}"`)
      // Try without is_active filter to see if that's the issue
      const { data: affiliateWithoutActive } = await supabase
        .from("affiliates")
        .select("*")
        .eq("tracking_slug", token)
        .maybeSingle()
      
      if (affiliateWithoutActive) {
        console.error(`Affiliate found but is_active is false: ${affiliateWithoutActive.is_active}`)
      }
      
      return NextResponse.json(
        { error: "Affiliate tracking link not found" },
        { status: 404 }
      )
    }

    // Get all payments with this affiliate's discount code
    // amount_paid = what customer actually paid (for revenue display)
    // amount_original = full price before discount (for commission calculation)
    const { data: payments, error: paymentsError } = await supabase
      .from("payments")
      .select("id, amount_paid, amount_original, payment_date, plan_id, billing_interval, user_id, discount_code")
      .eq("discount_code", affiliate.discount_code)
      .eq("payment_status", "completed")
      .order("payment_date", { ascending: false })

    if (paymentsError) {
      console.error("Error fetching payments:", paymentsError)
      // Don't fail if payments error - just use empty array (affiliate might have no referrals yet)
    }

    // Get all user profiles to check subscription status
    const { data: userProfiles, error: profilesError } = await supabase
      .from("user_profiles")
      .select("user_id, subscription_status, subscription_type")
      .in("subscription_type", ["early_adopter", "starter", "growth", "business"]) // Paid subscriptions including Early Adopter

    if (profilesError) {
      console.error("Error fetching user profiles:", profilesError)
    }

    // IMPORTANT: Commission is calculated on ALL payments, regardless of current subscription status
    // If a user paid, the affiliate gets commission - even if account is deleted, suspended, or cancelled
    // Filter to active users only for referral count display, but commission includes all payments
    const activeUserIds = new Set(
      (userProfiles || [])
        .filter(p => p.subscription_status === "active")
        .map(p => p.user_id)
    )

    // Use ALL payments for commission calculation
    const allPayments = payments || []

    // Sort by date ascending (oldest first) for proper tier calculation
    const sortedPayments = [...allPayments].sort(
      (a, b) => new Date(a.payment_date).getTime() - new Date(b.payment_date).getTime()
    )

    // Filter to active users only for referral count
    const activePaymentsForCount = sortedPayments.filter(p => activeUserIds.has(p.user_id))

    // Calculate stats - commission on ALL payments, but count only active referrals
    let totalRevenue = 0
    let totalCommissions = 0
    let unpaidCommissions = 0 // Commissions since last payment
    let activeReferralCount = 0
    let unpaidReferralCount = 0 // Referrals since last payment
    let firstReferralDate: string | null = null
    let lastReferralDate: string | null = null

    // Get last paid date to calculate unpaid commissions
    const lastPaidAt = affiliate.last_paid_at ? new Date(affiliate.last_paid_at) : null
    const totalCommissionsPaid = parseFloat((affiliate.total_commissions_paid || 0).toString())

    const paymentCommissionMap = new Map<string, number>()
    sortedPayments.forEach((payment, index) => {
      const amountPaid = parseFloat(payment.amount_paid.toString())
      const displayAmount = getDisplayAmount(amountPaid, payment.plan_id ?? null, payment.billing_interval ?? null)
      totalRevenue += displayAmount
      
      if (activeUserIds.has(payment.user_id)) {
        activeReferralCount++
      }

      const commission = calculateProgressiveCommission(
        displayAmount,
        parseFloat(affiliate.commission_rate_tier1.toString()),
        affiliate.commission_rate_tier2 ? parseFloat(affiliate.commission_rate_tier2.toString()) : null,
        affiliate.tier1_threshold || 100,
        index
      )
      paymentCommissionMap.set(payment.id, commission)
      totalCommissions += commission

      const paymentDate = new Date(payment.payment_date)
      if (!lastPaidAt || paymentDate > lastPaidAt) {
        unpaidCommissions += commission
        unpaidReferralCount++
      }

      const paymentDateStr = payment.payment_date
      if (!firstReferralDate || paymentDateStr < firstReferralDate) {
        firstReferralDate = paymentDateStr
      }
      if (!lastReferralDate || paymentDateStr > lastReferralDate) {
        lastReferralDate = paymentDateStr
      }
    })

    // Calculate current tier (even if 0 referrals, still tier 1)
    const tier1Threshold = affiliate.tier1_threshold || 100
    const currentTier = activeReferralCount === 0 ? 1 : Math.floor((activeReferralCount - 1) / tier1Threshold) + 1
    const currentCommissionRate = affiliate.commission_rate_tier2
      ? parseFloat(affiliate.commission_rate_tier1.toString()) + (currentTier - 1) * parseFloat(affiliate.commission_rate_tier2.toString())
      : parseFloat(affiliate.commission_rate_tier1.toString())

    // Return data even if there are no referrals yet - this allows the page to show the affiliate info
    return NextResponse.json({
      name: affiliate.name,
      discountCode: affiliate.discount_code,
      commissionRateTier1: parseFloat(affiliate.commission_rate_tier1.toString()),
      commissionRateTier2: affiliate.commission_rate_tier2 ? parseFloat(affiliate.commission_rate_tier2.toString()) : null,
      tier1Threshold: tier1Threshold,
      totalRevenue: totalRevenue || 0,
      totalCommissions: totalCommissions || 0, // All-time total commissions
      unpaidCommissions: unpaidCommissions || 0, // Commissions since last payment
      totalCommissionsPaid: totalCommissionsPaid || 0, // Cumulative paid commissions
      lastPaidAt: affiliate.last_paid_at,
      referralCount: activeReferralCount, // Only active referrals (can be 0)
      unpaidReferralCount: unpaidReferralCount || 0, // Referrals since last payment
      firstReferralDate: firstReferralDate || null,
      lastReferralDate: lastReferralDate || null,
      currentTier,
      currentCommissionRate,
      referrals: (activePaymentsForCount || [])
        .map((p) => {
          const amountPaid = parseFloat(p.amount_paid.toString())
          const amountDisplay = getDisplayAmount(amountPaid, p.plan_id ?? null, p.billing_interval ?? null)
          return { ...p, amount_display: amountDisplay, commission: paymentCommissionMap.get(p.id) ?? 0 }
        })
        .sort((a, b) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime()),
    })
  } catch (error) {
    console.error("Error in affiliate GET:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
