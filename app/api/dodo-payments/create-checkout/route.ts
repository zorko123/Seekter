import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { dodoPayments, isDodoTestMode } from "@/lib/dodo-payments/client"
import { getDodoProductId } from "@/lib/dodo-payments/products"
import type { PlanId, BillingInterval } from "@/lib/subscription/plans"

export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const supabase = await createServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Parse request body
    const body = await request.json()
    const { planId, interval, referralCode, discountCode }: { 
      planId: PlanId
      interval: BillingInterval
      referralCode?: string
      discountCode?: string
    } = body

    if (!planId || !interval) {
      return NextResponse.json({ error: "Missing planId or interval" }, { status: 400 })
    }

    if (planId === "early_adopter" && process.env.NEXT_PUBLIC_EARLY_ADOPTER_SIGNUPS_OPEN === "false") {
      return NextResponse.json(
        { error: "Early Adopter plan is not available for new signups at this time." },
        { status: 400 }
      )
    }

    const productId = getDodoProductId(planId, interval)

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 
                   (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ||
                   "http://localhost:3000"
    const returnUrl = `${baseUrl}/api/dodo-payments/success`
    console.log(`[CHECKOUT] Using success callback URL: ${returnUrl}`)

    const metadata: Record<string, string> = {
      user_id: user.id,
      plan_id: planId,
      billing_interval: interval,
    }

    // Add referral code if provided
    if (referralCode && referralCode.trim()) {
      metadata.referral_code = referralCode.trim()
    }

    // Add discount code if provided (Dodo Payments may handle this separately)
    if (discountCode && discountCode.trim()) {
      metadata.discount_code = discountCode.trim()
    }

    // Create checkout session (pass discount_code so Dodo pre-applies it and shows correct price)
    const checkoutSession = await dodoPayments.checkoutSessions.create({
      product_cart: [
        {
          product_id: productId,
          quantity: 1,
        },
      ],
      return_url: returnUrl,
      metadata,
      ...(discountCode?.trim() ? { discount_code: discountCode.trim() } : {}),
    })

    if (!checkoutSession || !checkoutSession.session_id) {
      throw new Error("Failed to create checkout session")
    }

    // Store checkout session with discount/referral codes for webhook retrieval
    // Dodo Payments doesn't include discount codes in webhook payloads, so we need to store them
    // ALWAYS store checkout sessions so we can link them to subscriptions later
    // This is important because webhooks fire before we can link subscription_id
    const adminSupabase = createAdminClient()
    
    console.log(`[CHECKOUT] Storing checkout session:`)
    console.log(`  - session_id: ${checkoutSession.session_id}`)
    console.log(`  - user_id: ${user.id}`)
    console.log(`  - discount_code: ${discountCode?.trim() || "none"}`)
    console.log(`  - referral_code: ${referralCode?.trim() || "none"}`)
    console.log(`  - plan_id: ${planId}`)
    console.log(`  - billing_interval: ${interval}`)
    
    const { error: storeError } = await adminSupabase
      .from("checkout_sessions")
      .insert({
        dodo_session_id: checkoutSession.session_id,
        user_id: user.id,
        discount_code: discountCode?.trim() || null,
        referral_code: referralCode?.trim() || null,
      })

    if (storeError) {
      console.error(`[CHECKOUT] ✗ Error storing checkout session:`, storeError)
      // Don't fail the checkout creation if storage fails, but log it
    } else {
      console.log(`[CHECKOUT] ✓ Stored checkout session ${checkoutSession.session_id} with discount_code: ${discountCode || "none"}, referral_code: ${referralCode || "none"}`)
    }

    // Check if the SDK already returns a URL
    const session = checkoutSession as { url?: string; checkout_url?: string; session_id: string }
    let checkoutUrl = session.url || session.checkout_url

    // If not, construct the URL based on environment
    if (!checkoutUrl) {
      const isTestMode = isDodoTestMode()
      const domain = isTestMode 
        ? "test.checkout.dodopayments.com" 
        : "checkout.dodopayments.com"
      checkoutUrl = `https://${domain}/session/${checkoutSession.session_id}`
    }

    return NextResponse.json({
      url: checkoutUrl,
      session_id: checkoutSession.session_id,
    })
  } catch (error: any) {
    console.error("Error creating checkout session:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create checkout session" },
      { status: 500 }
    )
  }
}
