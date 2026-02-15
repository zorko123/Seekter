import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"

// Helper function to slugify a string (for tracking links)
function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '') // Remove special characters
    .replace(/[\s_-]+/g, '-') // Replace spaces and underscores with hyphens
    .replace(/^-+|-+$/g, '') // Remove leading/trailing hyphens
}

// Helper function to calculate commission based on progressive tiered structure
// Commission increases by tier2Rate every tier1Threshold ACTIVE subscribers
// Only counts users with active subscriptions
function calculateProgressiveCommission(
  amount: number,
  tier1Rate: number,
  tier2Rate: number | null, // Additional % per tier (e.g., 5% means 20% -> 25% -> 30%)
  tier1Threshold: number,
  activeUserIndex: number // Index of this user in the list of ACTIVE subscribers (0-based)
): number {
  // If no tier 2 rate specified, just use tier 1
  if (!tier2Rate) {
    return amount * (tier1Rate / 100)
  }

  // Calculate which tier this user is in
  // Tier 1: users 0-99 (first 100)
  // Tier 2: users 100-199 (next 100)
  // Tier 3: users 200-299 (next 100)
  // etc.
  const tierNumber = Math.floor(activeUserIndex / tier1Threshold) + 1
  const commissionRate = tier1Rate + (tierNumber - 1) * tier2Rate

  return amount * (commissionRate / 100)
}

// GET - List all affiliates and their stats
export async function GET(request: NextRequest) {
  try {
    const supabase = createAdminClient()

    // Get all affiliate profiles
    const { data: affiliateProfiles, error: affiliatesError } = await supabase
      .from("affiliates")
      .select("*")
      .order("created_at", { ascending: false })

    if (affiliatesError) {
      console.error("Error fetching affiliates:", affiliatesError)
      return NextResponse.json({ error: "Failed to fetch affiliates" }, { status: 500 })
    }

    // Get all payments with discount codes (which are our affiliate tracking codes)
    // amount_paid = what customer actually paid (used for revenue and commission)
    const { data: payments, error: paymentsError } = await supabase
      .from("payments")
      .select("discount_code, amount_paid, amount_original, payment_date, payment_status, plan_id, billing_interval, user_id")
      .not("discount_code", "is", null)
      .eq("payment_status", "completed")
      .order("payment_date", { ascending: false })

    if (paymentsError) {
      console.error("Error fetching payments:", paymentsError)
      return NextResponse.json({ error: "Failed to fetch payments" }, { status: 500 })
    }

    // Get all user profiles to check subscription status
    const { data: userProfiles, error: profilesError } = await supabase
      .from("user_profiles")
      .select("user_id, subscription_status, subscription_type")
      .in("subscription_type", ["starter", "growth", "business"]) // Only paid subscriptions

    if (profilesError) {
      console.error("Error fetching user profiles:", profilesError)
    }

    // Build affiliate stats by matching discount codes to affiliate profiles
    // IMPORTANT: Commission is calculated on ALL payments, regardless of current subscription status
    // If a user paid, the affiliate gets commission - even if account is deleted, suspended, or cancelled
    const affiliateStats = affiliateProfiles?.map((affiliate) => {
      // Find all payments with this affiliate's discount code
      const affiliatePayments = payments?.filter(
        (p) => p.discount_code?.toUpperCase() === affiliate.discount_code.toUpperCase()
      ) || []

      // Use ALL payments - commission is based on payment, not current subscription status
      // This ensures affiliates get paid even if user's account is later deleted, suspended, or cancelled
      const allPayments = affiliatePayments

      // Sort by payment date ascending (oldest first) for proper tier calculation
      const sortedPayments = [...allPayments].sort(
        (a, b) => new Date(a.payment_date).getTime() - new Date(b.payment_date).getTime()
      )

      // Calculate stats based on ALL payments (commission is earned when payment is made, not based on current status)
      // Filter to active users only for referral count display, but commission includes all payments
      const activeUserIds = new Set(
        (userProfiles || [])
          .filter(p => p.subscription_status === "active")
          .map(p => p.user_id)
      )
      const activePaymentsForCount = sortedPayments.filter(p => activeUserIds.has(p.user_id))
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

      sortedPayments.forEach((payment, index) => {
        // amount_paid = what customer actually paid (for revenue display)
        const amountPaid = parseFloat(payment.amount_paid.toString())
        totalRevenue += amountPaid
        
        // Count as active referral only if user currently has active subscription
        if (activeUserIds.has(payment.user_id)) {
          activeReferralCount++
        }

        // Commission is calculated on NET amount (after discount, before taxes)
        // amount_paid is the net amount customer paid after discount (what commission is calculated on)
        const commissionAmount = amountPaid // This is the net amount after discount (for commission calculation)
        
        // Calculate commission based on progressive tiered structure
        // Index represents position in ALL payments (0-based) - for tier calculation
        const commission = calculateProgressiveCommission(
          commissionAmount, // Net amount after discount (for commission calculation)
          parseFloat(affiliate.commission_rate_tier1.toString()),
          affiliate.commission_rate_tier2 ? parseFloat(affiliate.commission_rate_tier2.toString()) : null,
          affiliate.tier1_threshold || 100,
          index // Position in all payments list (for tier calculation)
        )
        totalCommissions += commission

        // If payment is after last_paid_at, add to unpaid commissions
        const paymentDate = new Date(payment.payment_date)
        if (!lastPaidAt || paymentDate > lastPaidAt) {
          unpaidCommissions += commission
          // Count unpaid referral only if user currently has active subscription
          if (activeUserIds.has(payment.user_id)) {
            unpaidReferralCount++
          }
        }

      const paymentDateStr = payment.payment_date
      if (!firstReferralDate || paymentDateStr < firstReferralDate) {
        firstReferralDate = paymentDateStr
      }
      if (!lastReferralDate || paymentDateStr > lastReferralDate) {
        lastReferralDate = paymentDateStr
      }
    })

    // Calculate current tier based on active referral count
      const tier1Threshold = affiliate.tier1_threshold || 100
      const currentTier = Math.floor(activeReferralCount / tier1Threshold) + 1
      const currentCommissionRate = affiliate.commission_rate_tier2
        ? parseFloat(affiliate.commission_rate_tier1.toString()) + (currentTier - 1) * parseFloat(affiliate.commission_rate_tier2.toString())
        : parseFloat(affiliate.commission_rate_tier1.toString())

      return {
        id: affiliate.id,
        name: affiliate.name,
        discountCode: affiliate.discount_code,
        commissionRateTier1: parseFloat(affiliate.commission_rate_tier1.toString()),
        commissionRateTier2: affiliate.commission_rate_tier2 ? parseFloat(affiliate.commission_rate_tier2.toString()) : null,
        tier1Threshold: tier1Threshold,
        isActive: affiliate.is_active,
        trackingSlug: affiliate.tracking_slug,
        trackingLink: affiliate.tracking_slug ? `/affiliate/${affiliate.tracking_slug}` : null,
        notes: affiliate.notes,
        totalRevenue,
        totalCommissions, // All-time total commissions
        unpaidCommissions, // Commissions since last payment
        totalCommissionsPaid, // Cumulative paid commissions
        lastPaidAt: affiliate.last_paid_at,
        referralCount: activeReferralCount, // Only active referrals
        unpaidReferralCount, // Referrals since last payment
        firstReferralDate,
        lastReferralDate,
        currentTier,
        currentCommissionRate,
        payments: affiliatePayments, // All payments for reference
        activePayments: activePaymentsForCount, // Only active payments
      }
    }) || []

    // Sort by total revenue
    affiliateStats.sort((a, b) => b.totalRevenue - a.totalRevenue)

    // Calculate total stats
    const totalStats = {
      totalAffiliates: affiliateStats.length,
      totalReferralRevenue: affiliateStats.reduce((sum, a) => sum + a.totalRevenue, 0),
      totalCommissionsOwed: affiliateStats.reduce((sum, a) => sum + a.unpaidCommissions, 0), // Unpaid commissions to pay
      totalCommissionsPaid: affiliateStats.reduce((sum, a) => sum + a.totalCommissionsPaid, 0), // Total paid commissions
      totalReferrals: affiliateStats.reduce((sum, a) => sum + a.referralCount, 0),
    }

    return NextResponse.json({
      affiliates: affiliateStats,
      stats: totalStats,
    })
  } catch (error) {
    console.error("Error in affiliates GET:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// POST - Create a new affiliate
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      name,
      discountCode,
      commissionRateTier1,
      commissionRateTier2,
      tier1Threshold,
      notes,
    } = body

    if (!name || !discountCode) {
      return NextResponse.json(
        { error: "Name and discount code are required" },
        { status: 400 }
      )
    }

    const supabase = createAdminClient()

    // Generate slug from affiliate name
    let trackingSlug = slugify(name)
    
    // Ensure uniqueness by checking if slug exists
    let slugExists = true
    let attempt = 0
    while (slugExists && attempt < 10) {
      const { data: existing } = await supabase
        .from("affiliates")
        .select("id")
        .eq("tracking_slug", trackingSlug)
        .single()
      
      if (!existing) {
        slugExists = false
      } else {
        trackingSlug = `${slugify(name)}-${attempt + 1}`
        attempt++
      }
    }

    // Insert new affiliate
    const { data: affiliate, error } = await supabase
      .from("affiliates")
      .insert({
        name: name.trim(),
        discount_code: discountCode.trim().toUpperCase(),
        commission_rate_tier1: commissionRateTier1 || 20.00,
        commission_rate_tier2: commissionRateTier2 || null,
        tier1_threshold: tier1Threshold || 100,
        tracking_slug: trackingSlug,
        notes: notes || null,
        is_active: true,
      })
      .select()
      .single()

    if (error) {
      console.error("Error creating affiliate:", error)
      if (error.code === "23505") {
        // Unique constraint violation
        return NextResponse.json(
          { error: "Discount code or tracking slug already exists" },
          { status: 400 }
        )
      }
      return NextResponse.json({ error: "Failed to create affiliate" }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      affiliate: {
        ...affiliate,
        trackingLink: `/affiliate/${affiliate.tracking_slug}`,
      },
    })
  } catch (error) {
    console.error("Error in affiliates POST:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// PUT - Update an affiliate
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      id,
      name,
      discountCode,
      commissionRateTier1,
      commissionRateTier2,
      tier1Threshold,
      isActive,
      notes,
    } = body

    if (!id) {
      return NextResponse.json({ error: "Affiliate ID is required" }, { status: 400 })
    }

    const supabase = createAdminClient()

    const updateData: any = {
      updated_at: new Date().toISOString(),
    }

    if (name) {
      updateData.name = name.trim()
      // Update tracking slug if name changes
      const newSlug = slugify(name)
      // Check if new slug is available (excluding current affiliate)
      const { data: existing } = await supabase
        .from("affiliates")
        .select("id")
        .eq("tracking_slug", newSlug)
        .neq("id", id)
        .single()
      
      if (!existing) {
        updateData.tracking_slug = newSlug
      }
    }
    if (discountCode) updateData.discount_code = discountCode.trim().toUpperCase()
    if (commissionRateTier1 !== undefined) updateData.commission_rate_tier1 = commissionRateTier1
    if (commissionRateTier2 !== undefined) updateData.commission_rate_tier2 = commissionRateTier2
    if (tier1Threshold !== undefined) updateData.tier1_threshold = tier1Threshold
    if (isActive !== undefined) updateData.is_active = isActive
    if (notes !== undefined) updateData.notes = notes

    const { data: affiliate, error } = await supabase
      .from("affiliates")
      .update(updateData)
      .eq("id", id)
      .select()
      .single()

    if (error) {
      console.error("Error updating affiliate:", error)
      return NextResponse.json({ error: "Failed to update affiliate" }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      affiliate: {
        ...affiliate,
        trackingLink: `/affiliate/${affiliate.tracking_slug}`,
      },
    })
  } catch (error) {
    console.error("Error in affiliates PUT:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
