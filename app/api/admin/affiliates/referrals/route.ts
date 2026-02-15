import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { getDisplayAmount } from "@/lib/subscription/plans"

// GET - Get detailed referral data (all payments with referral codes)
export async function GET(request: NextRequest) {
  try {
    const supabase = createAdminClient()
    const searchParams = request.nextUrl.searchParams
    const referralCode = searchParams.get("code")

    let query = supabase
      .from("payments")
      .select(`
        id,
        user_id,
        referral_code,
        discount_code,
        amount_paid,
        amount_original,
        plan_id,
        billing_interval,
        payment_date,
        payment_status
      `)
      .not("discount_code", "is", null) // Use discount_code as affiliate tracking
      .eq("payment_status", "completed")
      .order("payment_date", { ascending: false })

    if (referralCode) {
      query = query.eq("discount_code", referralCode)
    }

    const { data: referrals, error } = await query

    if (error) {
      console.error("Error fetching referrals:", error)
      return NextResponse.json({ error: "Failed to fetch referrals" }, { status: 500 })
    }

    // Get all affiliates to match discount codes to affiliate names and commission rates
    const { data: allAffiliates } = await supabase
      .from("affiliates")
      .select("discount_code, name, commission_rate_tier1, commission_rate_tier2, tier1_threshold")

    // Create a map of discount codes to affiliate info
    const affiliateMap = new Map()
    allAffiliates?.forEach((aff) => {
      affiliateMap.set(aff.discount_code.toUpperCase(), {
        name: aff.name,
        commissionRateTier1: parseFloat(aff.commission_rate_tier1.toString()),
        commissionRateTier2: aff.commission_rate_tier2 ? parseFloat(aff.commission_rate_tier2.toString()) : null,
        tier1Threshold: aff.tier1_threshold || 100,
      })
    })

    // Get user emails and match with affiliate info, calculate commission
    const referralsWithEmails = await Promise.all(
      (referrals || []).map(async (referral: any) => {
        try {
          const { data: userData } = await supabase.auth.admin.getUserById(referral.user_id)
          
          // Find affiliate info
          const affiliateInfo = referral.discount_code 
            ? affiliateMap.get(referral.discount_code.toUpperCase())
            : null

          // Commission on display amount (capped at plan price) so multi-currency/wrong amounts don't overpay
          let commission = 0
          if (affiliateInfo) {
            const amountPaid = parseFloat(referral.amount_paid.toString())
            const displayAmount = getDisplayAmount(amountPaid, referral.plan_id ?? null, referral.billing_interval ?? null)
            commission = displayAmount * (affiliateInfo.commissionRateTier1 / 100)
          }

          return {
            ...referral,
            userEmail: userData?.user?.email || "unknown@email.com",
            userName: userData?.user?.user_metadata?.name || 
                     userData?.user?.user_metadata?.full_name ||
                     referral.user_id.substring(0, 8),
            affiliateName: affiliateInfo?.name || "Unknown Affiliate",
            commission: commission,
          }
        } catch (error) {
          return {
            ...referral,
            userEmail: "unknown@email.com",
            userName: referral.user_id.substring(0, 8),
            affiliateName: "Unknown Affiliate",
            commission: 0,
          }
        }
      })
    )

    return NextResponse.json({ referrals: referralsWithEmails })
  } catch (error) {
    console.error("Error in referrals GET:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
