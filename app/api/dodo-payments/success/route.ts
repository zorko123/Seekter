import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { PLANS, getDisplayAmount } from "@/lib/subscription/plans"
import { dodoPayments } from "@/lib/dodo-payments/client"
import { getPlanFromProductId } from "@/lib/dodo-payments/products"

export async function GET(request: NextRequest) {
  try {
    console.log(`[SUCCESS CALLBACK] Starting success callback processing`)
    
    // Get authenticated user
    const supabase = await createServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      console.error(`[SUCCESS CALLBACK] ✗ Unauthorized - no user found`)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`[SUCCESS CALLBACK] User authenticated: ${user.id}`)

    // Create admin client early - needed for discount code updates
    const adminSupabase = createAdminClient()

    // Get query parameters - Dodo Payments may use different parameter names
    const searchParams = request.nextUrl.searchParams
    const subscriptionId = searchParams.get("subscription_id") || 
                          searchParams.get("subscription") ||
                          searchParams.get("subscriptionId")
    const status = searchParams.get("status") || 
                   searchParams.get("subscription_status") ||
                   "active"
    
    console.log(`[SUCCESS CALLBACK] Query parameters:`)
    console.log(`  - subscription_id: ${subscriptionId || "missing"}`)
    console.log(`  - status: ${status}`)
    console.log(`  - All params:`, Object.fromEntries(searchParams.entries()))

    if (!subscriptionId) {
      // Return from Dodo portal (e.g. after updating payment method) often has no subscription_id in URL – send to settings so they see updated status once webhook runs
      const settingsUrl = new URL("/settings", request.nextUrl.origin)
      settingsUrl.searchParams.set("payment_updated", "1")
      return NextResponse.redirect(settingsUrl)
    }

    // Fetch subscription details from Dodo Payments
    console.log(`[SUCCESS CALLBACK] Fetching subscription ${subscriptionId} from Dodo Payments...`)
    let subscription
    try {
      subscription = await dodoPayments.subscriptions.retrieve(subscriptionId)
      console.log(`[SUCCESS CALLBACK] ✓ Retrieved subscription:`)
      console.log(`  - subscription_id: ${subscriptionId}`)
      console.log(`  - status: ${subscription.status}`)
      console.log(`  - product_id: ${subscription.product_id}`)
      console.log(`  - customer_id: ${subscription.customer?.customer_id || (subscription as { customer_id?: string }).customer_id}`)
      console.log(`  - discount_id: ${subscription.discount_id || "none"}`)
      
      // ============================================
      // DISCOUNT CODE TRACKING IN SUCCESS CALLBACK
      // ============================================
      console.log(`\n[SUCCESS CALLBACK - DISCOUNT] ==========================================`)
      console.log(`[SUCCESS CALLBACK - DISCOUNT] Checking subscription for discount code`)
      console.log(`[SUCCESS CALLBACK - DISCOUNT] Subscription ID: ${subscriptionId}`)
      console.log(`[SUCCESS CALLBACK - DISCOUNT] Subscription discount_id: ${subscription.discount_id || "NULL"}`)
      
      // CRITICAL: Get discount code from subscription if user applied it in checkout UI
      // This is the actual discount code that was applied, not what we passed in metadata
      if (subscription.discount_id) {
        console.log(`[SUCCESS CALLBACK - DISCOUNT] ✓ Subscription has discount_id: ${subscription.discount_id}`)
        try {
          const discount = await dodoPayments.discounts.retrieve(subscription.discount_id)
          const appliedDiscountCode = discount.code || null
          console.log(`[SUCCESS CALLBACK - DISCOUNT] ✓ Retrieved discount from Dodo Payments:`)
          console.log(`[SUCCESS CALLBACK - DISCOUNT]   - discount_id: ${subscription.discount_id}`)
          console.log(`[SUCCESS CALLBACK - DISCOUNT]   - discount_code: ${appliedDiscountCode || "NULL"}`)
          console.log(`[SUCCESS CALLBACK - DISCOUNT]   - discount_type: ${discount.type || "NULL"}`)
          console.log(`[SUCCESS CALLBACK - DISCOUNT]   - discount_amount: ${discount.amount || "NULL"} ${discount.type === "percentage" ? `(${discount.amount ? (discount.amount / 100).toFixed(1) : 0}% - amount is in basis points, 2000 = 20%)` : ""}`)
          
          // Update checkout_sessions with discount code (and link subscription if not already)
          if (appliedDiscountCode) {
            console.log(`[SUCCESS CALLBACK - DISCOUNT] Updating checkout_sessions with discount_code: ${appliedDiscountCode}`)
            const { data: linked } = await adminSupabase
              .from("checkout_sessions")
              .select("id")
              .eq("dodo_subscription_id", subscriptionId)
              .limit(1)
              .maybeSingle()
            if (!linked) {
              const { data: unlinked } = await adminSupabase
                .from("checkout_sessions")
                .select("id")
                .eq("user_id", user.id)
                .is("dodo_subscription_id", null)
                .order("created_at", { ascending: false })
                .limit(1)
                .maybeSingle()
              if (unlinked?.id) {
                await adminSupabase
                  .from("checkout_sessions")
                  .update({ dodo_subscription_id: subscriptionId, discount_code: appliedDiscountCode })
                  .eq("id", unlinked.id)
              }
            }
            const { error: updateSessionError } = await adminSupabase
              .from("checkout_sessions")
              .update({ discount_code: appliedDiscountCode })
              .eq("dodo_subscription_id", subscriptionId)

            if (updateSessionError) {
              console.error(`[SUCCESS CALLBACK - DISCOUNT] ✗ Error updating checkout_sessions:`, updateSessionError)
            } else {
              console.log(`[SUCCESS CALLBACK - DISCOUNT] ✓ Updated checkout_sessions with discount code: ${appliedDiscountCode}`)
              
              // Check if it matches an affiliate
              const { data: affiliate } = await adminSupabase
                .from("affiliates")
                .select("id, name, discount_code")
                .eq("discount_code", appliedDiscountCode)
                .eq("is_active", true)
                .single()
              
              if (affiliate) {
                console.log(`[SUCCESS CALLBACK - DISCOUNT] ✓ Affiliate match found:`)
                console.log(`[SUCCESS CALLBACK - DISCOUNT]   - affiliate_id: ${affiliate.id}`)
                console.log(`[SUCCESS CALLBACK - DISCOUNT]   - affiliate_name: ${affiliate.name}`)
                console.log(`[SUCCESS CALLBACK - DISCOUNT]   - discount_code: ${affiliate.discount_code}`)
              } else {
                console.log(`[SUCCESS CALLBACK - DISCOUNT] ⚠ No active affiliate found for discount code: ${appliedDiscountCode}`)
              }
            }
          } else {
            console.log(`[SUCCESS CALLBACK - DISCOUNT] ⚠ Discount has no code field`)
          }
        } catch (discountError: any) {
          console.error(`[SUCCESS CALLBACK - DISCOUNT] ✗ Error fetching discount details:`, discountError)
          console.error(`[SUCCESS CALLBACK - DISCOUNT] Error message:`, discountError.message)
        }
      } else {
        console.log(`[SUCCESS CALLBACK - DISCOUNT] ⚠ Subscription does NOT have discount_id`)
        console.log(`[SUCCESS CALLBACK - DISCOUNT] This means no discount code was applied in checkout`)
      }
      console.log(`[SUCCESS CALLBACK - DISCOUNT] ==========================================\n`)
    } catch (error: any) {
      console.error(`[SUCCESS CALLBACK] ✗ Error fetching subscription from Dodo Payments:`, error)
      return NextResponse.json(
        { error: "Failed to fetch subscription details" },
        { status: 500 }
      )
    }

    if (!subscription) {
      return NextResponse.json({ error: "Subscription not found" }, { status: 404 })
    }

    // Get customer ID from subscription (customer object contains customer_id)
    const customerId = subscription.customer?.customer_id || (subscription as { customer_id?: string }).customer_id || null
    const subscriptionStatus = status || subscription.status || "active"
    
    if (!customerId) {
      console.error("No customer ID found in subscription:", subscription)
      return NextResponse.json(
        { error: "Customer ID not found in subscription" },
        { status: 400 }
      )
    }

    // Ensure checkout_sessions has dodo_customer_id for this subscription (used for portal, affiliate, etc.)
    const { data: sessionBySub } = await adminSupabase
      .from("checkout_sessions")
      .select("id")
      .eq("dodo_subscription_id", subscriptionId)
      .limit(1)
      .maybeSingle()
    if (sessionBySub?.id) {
      await adminSupabase
        .from("checkout_sessions")
        .update({ dodo_customer_id: customerId })
        .eq("dodo_subscription_id", subscriptionId)
    } else {
      const { data: unlinked } = await adminSupabase
        .from("checkout_sessions")
        .select("id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()
      if (unlinked?.id) {
        await adminSupabase
          .from("checkout_sessions")
          .update({ dodo_subscription_id: subscriptionId, dodo_customer_id: customerId })
          .eq("id", unlinked.id)
      }
    }

    // Get plan details from subscription metadata or product
    // We need to determine plan_id and billing_interval from the subscription
    let planId: string | null = null
    let billingInterval: string | null = null

    // Try to get from metadata first
    if (subscription.metadata) {
      planId = subscription.metadata.plan_id || null
      billingInterval = subscription.metadata.billing_interval || null
    }

    // If not in metadata, infer from product_id (Starter has 3-day trial in Dodo)
    if (!planId && subscription.product_id) {
      const planInfo = getPlanFromProductId(subscription.product_id)
      if (planInfo) {
        planId = planInfo.planId
        billingInterval = planInfo.interval
      }
    }

    // If still no plan info, try to get from checkout session metadata
    // We'll need to check the user's profile for any pending subscription info
    // adminSupabase is already created above (line 30)
    
    // First, try to get plan info from checkout_sessions table using subscription_id
    let checkoutSessionData: { plan_id?: string; billing_interval?: string } | null = null
    try {
      const { data: checkoutSession } = await adminSupabase
        .from("checkout_sessions")
        .select("dodo_subscription_id")
        .eq("dodo_subscription_id", subscriptionId)
        .single()
      
      // If we found the checkout session, we can get metadata from it
      // But for now, we'll rely on the subscription product_id
    } catch (error) {
      console.log("Could not find checkout session, will use subscription product_id")
    }
    
    const { data: profile } = await adminSupabase
      .from("user_profiles")
      .select("subscription_type, billing_interval, subscription_status")
      .eq("user_id", user.id)
      .single()

    const wasInactive = profile?.subscription_status === "expired" || profile?.subscription_status === "cancelled"

    if (!planId && profile?.subscription_type) {
      planId = profile.subscription_type
    }
    if (!billingInterval && profile?.billing_interval) {
      billingInterval = profile.billing_interval
    }

    // Starter has 3-day trial in Dodo; set trial_end_date from next_billing_date
    let trialEndDate: string | null = null
    if (planId === "starter" && subscription.next_billing_date) {
      const nextBilling = new Date(subscription.next_billing_date)
      const created = subscription.created_at ? new Date(subscription.created_at) : new Date()
      const now = new Date()
      
      // Only set trial for Starter plan if next_billing_date is in the future
      if (nextBilling > now) {
        const daysUntilBilling = Math.ceil((nextBilling.getTime() - created.getTime()) / (1000 * 60 * 60 * 24))
        if (daysUntilBilling >= 2 && daysUntilBilling <= 4) {
          trialEndDate = subscription.next_billing_date
        } else {
          const trialEnd = new Date(created)
          trialEnd.setDate(trialEnd.getDate() + 3)
          trialEndDate = trialEnd.toISOString()
        }
      }
    }
    if (planId === "growth" || planId === "business") {
      trialEndDate = null
    }

    // Update user profile with subscription information. Reset usage to 0 so upgrade shows fresh slate.
    const updateData: any = {
      subscription_status: subscriptionStatus,
      dodo_customer_id: customerId,
      dodo_subscription_id: subscriptionId,
      usage_reset_date: new Date().toISOString(),
      pending_downgrade_to: null,
      pending_downgrade_interval: null,
      pending_billing_interval: null,
      last_plan_change_at: new Date().toISOString(),
      website_scans_used: 0,
      website_leads_used: 0,
      client_scans_used: 0,
      client_leads_used: 0,
      ai_insights_used: 0,
    }

    const isStarterTrial = planId === "starter" && !!trialEndDate
    updateData.has_ever_had_paid_subscription = !isStarterTrial
    if (planId) {
      updateData.subscription_type = planId
      updateData.current_plan_id = planId
    }
    if (billingInterval) updateData.billing_interval = billingInterval
    updateData.trial_end_date = (planId === "starter" && trialEndDate) ? trialEndDate : null
    if (planId === "growth" || planId === "business") updateData.trial_end_date = null

    console.log(`[SUCCESS CALLBACK] Updating user profile with:`)
    console.log(`  - subscription_type: ${planId || "none"}`)
    console.log(`  - current_plan_id: ${planId || "none"}`)
    console.log(`  - subscription_status: ${subscriptionStatus}`)
    console.log(`  - billing_interval: ${billingInterval ?? "none"}`)
    console.log(`  - dodo_customer_id: ${customerId}`)
    console.log(`  - dodo_subscription_id: ${subscriptionId}`)
    console.log(`  - has_ever_had_paid_subscription: ${!isStarterTrial}`)
    console.log(`  - trial_end_date: ${trialEndDate || "none"}`)
    
    const { error: updateError } = await adminSupabase
      .from("user_profiles")
      .update(updateData)
      .eq("user_id", user.id)

    if (updateError) {
      console.error(`[SUCCESS CALLBACK] ✗ Error updating user profile:`, updateError)
      return NextResponse.json(
        { error: "Failed to update user profile" },
        { status: 500 }
      )
    }

    console.log(`[SUCCESS CALLBACK] ✓ Subscription updated for user ${user.id}: ${planId || "unknown"} (${billingInterval || "unknown"}) - ${subscriptionStatus}`)

    // Admin notification: user bought a plan (any plan including Early Adopter)
    try {
      const planLabels: Record<string, string> = { early_adopter: "Early Adopter", starter: "Starter", growth: "Growth", business: "Business" }
      const planLabel = (planId && planLabels[planId]) || planId || "Unknown"
      const { data: authUser } = await adminSupabase.auth.admin.getUserById(user.id)
      const userEmail = authUser?.user?.email || user.id
      await adminSupabase.from("notifications").insert({
        type: "plan_change",
        title: `${userEmail} bought ${planLabel} (${billingInterval || "—"})`,
        description: `New subscription: ${planLabel}, billed ${billingInterval || "—"}.`,
        read: false,
      })
    } catch (notifErr) {
      console.error("[SUCCESS CALLBACK] Failed to create new-subscription notification:", notifErr)
    }
    
    // Save payment to payments table for affiliate tracking (skip when still in trial - no charge yet)
    if (!trialEndDate) {
    try {
      // Get discount code from checkout_sessions (should be updated above)
      const { data: checkoutSession } = await adminSupabase
        .from("checkout_sessions")
        .select("discount_code, referral_code")
        .eq("dodo_subscription_id", subscriptionId)
        .single()

      let finalDiscountCode = checkoutSession?.discount_code || null
      
      // If still no discount code, get it from subscription
      if (!finalDiscountCode && subscription.discount_id) {
        try {
          const discount = await dodoPayments.discounts.retrieve(subscription.discount_id)
          finalDiscountCode = discount.code || null
          console.log(`[SUCCESS CALLBACK] Retrieved discount_code from subscription: ${finalDiscountCode || "none"}`)
        } catch (error) {
          console.error(`[SUCCESS CALLBACK] Error fetching discount:`, error)
        }
      }

      // Get payment amount: prefer settlement amount (USD) for Adaptive Currency so we never store MYR/etc as USD
      const planKey = (planId || "growth") as keyof typeof PLANS
      const plan = PLANS[planKey]
      const fullPlanPrice = plan ? (billingInterval === "yearly" ? plan.yearlyPrice : plan.monthlyPrice) : null

      let finalAmountPaid: number | null = null
      let useSettlementCurrency = false

      try {
        const subDetails = subscription as { latest_payment?: { payment_id?: string } }
        const paymentId = subDetails.latest_payment?.payment_id
        if (paymentId) {
          const payment = await dodoPayments.payments.retrieve(paymentId)
          const pay = payment as { settlement_amount?: number; settlement_currency?: string }
          if (pay.settlement_amount != null && pay.settlement_currency === "USD") {
            finalAmountPaid = parseFloat(pay.settlement_amount.toString()) / 100
            useSettlementCurrency = true
            console.log(`[SUCCESS CALLBACK] Using settlement amount (USD): $${finalAmountPaid}`)
          }
        }
      } catch (err) {
        console.warn(`[SUCCESS CALLBACK] Could not fetch payment for settlement amount:`, err)
      }

      if (finalAmountPaid == null) {
        // Fallback: subscription amounts (may be in customer currency, e.g. MYR - do not use for non-USD)
        const sub = subscription as { amount_total?: number; amount_subtotal?: number; amount?: number; currency?: string }
        const amountTotal = sub.amount_total || sub.amount || null
        const amountSubtotal = sub.amount_subtotal || null
        const customerCurrency = (sub.currency || "").toUpperCase()
        if (customerCurrency === "USD") {
          if (amountSubtotal) {
            finalAmountPaid = parseFloat(amountSubtotal.toString()) / 100
            console.log(`[SUCCESS CALLBACK] Using amount_subtotal (USD): $${finalAmountPaid}`)
          } else if (amountTotal) {
            finalAmountPaid = parseFloat(amountTotal.toString()) / 100
            console.log(`[SUCCESS CALLBACK] Using amount_total (USD): $${finalAmountPaid}`)
          }
        }
        if (finalAmountPaid == null && customerCurrency !== "USD" && fullPlanPrice) {
          finalAmountPaid = fullPlanPrice
          useSettlementCurrency = true
          console.log(`[SUCCESS CALLBACK] Non-USD subscription (${customerCurrency}); using plan price (USD): $${finalAmountPaid}`)
        }
      }
      
      // amount_original = full price before discount (for display/affiliate)
      let finalAmountOriginal = fullPlanPrice ?? finalAmountPaid ?? 0

      // If still no amount, use plan pricing as fallback
      if (!finalAmountPaid || finalAmountPaid === 0) {
        if (fullPlanPrice) {
          // Calculate discounted amount if we have a discount code
          if (finalDiscountCode && subscription.discount_id) {
            try {
              const discount = await dodoPayments.discounts.retrieve(subscription.discount_id)
              if (discount.type === "percentage" && discount.amount) {
                const discountPercent = discount.amount / 100 // Convert from basis points
                finalAmountPaid = fullPlanPrice * (1 - discountPercent / 100)
                console.log(`[SUCCESS CALLBACK] Calculated discounted amount: $${fullPlanPrice} - ${discountPercent}% = $${finalAmountPaid}`)
              } else if ((discount as { type?: string }).type === "fixed" && discount.amount) {
                const discountAmount = parseFloat(discount.amount.toString()) / 100
                finalAmountPaid = Math.max(0, fullPlanPrice - discountAmount)
                console.log(`[SUCCESS CALLBACK] Calculated discounted amount: $${fullPlanPrice} - $${discountAmount} = $${finalAmountPaid}`)
              } else {
                finalAmountPaid = fullPlanPrice
                console.warn(`[SUCCESS CALLBACK] Could not calculate discount, using full price`)
              }
            } catch (error) {
              finalAmountPaid = fullPlanPrice
              console.warn(`[SUCCESS CALLBACK] Error calculating discount, using full price:`, error)
            }
          } else {
            finalAmountPaid = fullPlanPrice
            console.log(`[SUCCESS CALLBACK] Using plan pricing from PLANS: $${finalAmountPaid} for ${planId} (${billingInterval})`)
          }
        } else {
          finalAmountPaid = 59.99
          console.warn(`[SUCCESS CALLBACK] Plan ${planId} not found in PLANS, using fallback: $${finalAmountPaid}`)
        }
      }
      
      // Cap at plan price so we never store wrong-currency or inflated amounts
      const amountToStore = getDisplayAmount(finalAmountPaid!, planId || null, billingInterval || null)
      const currencyToStore = useSettlementCurrency || (subscription as { currency?: string }).currency === "USD" ? "USD" : (subscription as { currency?: string }).currency || "USD"

      console.log(`[SUCCESS CALLBACK] Payment amounts:`)
      console.log(`  - amount_original (full price): $${finalAmountOriginal}`)
      console.log(`  - amount_paid (stored): $${amountToStore}${amountToStore !== finalAmountPaid ? ` (capped from $${finalAmountPaid})` : ""}`)
      console.log(`  - currency: ${currencyToStore}`)
      console.log(`  - discount_code: ${finalDiscountCode || "none"}`)

      if (amountToStore > 0) {
        // Check if payment already exists
        const { data: existingPayment } = await adminSupabase
          .from("payments")
          .select("id")
          .eq("dodo_subscription_id", subscriptionId)
          .eq("payment_status", "completed")
          .maybeSingle()

        if (!existingPayment) {
          // Get checkout session details for missing fields
          const { data: fullCheckoutSession } = await adminSupabase
            .from("checkout_sessions")
            .select("dodo_session_id, referral_code")
            .eq("dodo_subscription_id", subscriptionId)
            .maybeSingle()
          
          // Get payment ID from subscription if available
          // Dodo Payments subscription may have payment information
          let dodoPaymentId = null
          try {
            // Try to get latest payment from subscription
            const subscriptionDetails = await dodoPayments.subscriptions.retrieve(subscriptionId)
            const details = subscriptionDetails as { latest_payment?: { payment_id?: string } }
            if (details.latest_payment) {
              dodoPaymentId = details.latest_payment.payment_id || null
            }
          } catch (error) {
            console.warn(`[SUCCESS CALLBACK] Could not retrieve payment ID from subscription`)
          }
          
          // Save payment for affiliate tracking
          // amount_paid = what customer actually paid (from Dodo Payments - this is what they paid after discount)
          // amount_original = full price before discount (for reference)
          // Commission will be calculated on amount_paid (the net amount after discount)
          const paymentData = {
            user_id: user.id,
            dodo_customer_id: customerId,
            dodo_subscription_id: subscriptionId,
            dodo_checkout_session_id: fullCheckoutSession?.dodo_session_id || null,
            dodo_payment_id: dodoPaymentId,
            amount_paid: amountToStore,
            amount_original: finalAmountOriginal || amountToStore,
            currency: currencyToStore,
            plan_id: planId || "growth",
            billing_interval: billingInterval || "monthly",
            discount_code: finalDiscountCode,
            referral_code: fullCheckoutSession?.referral_code || checkoutSession?.referral_code || null,
            payment_status: 'completed',
            payment_date: new Date().toISOString(),
          }
          
          console.log(`[SUCCESS CALLBACK] Saving payment with all fields:`)
          console.log(`  - amount_original (full price): $${paymentData.amount_original}`)
          console.log(`  - amount_paid (USD): $${paymentData.amount_paid}`)
          console.log(`  - dodo_checkout_session_id: ${paymentData.dodo_checkout_session_id || "none"}`)
          console.log(`  - dodo_payment_id: ${paymentData.dodo_payment_id || "none"}`)
          console.log(`  - referral_code: ${paymentData.referral_code || "none"}`)
          console.log(`  - currency: ${paymentData.currency}`)
          console.log(`  - discount_code: ${paymentData.discount_code || "none"}`)

          console.log(`[SUCCESS CALLBACK] Saving payment to database:`, {
            amount_paid: amountToStore,
            discount_code: finalDiscountCode,
            plan_id: planId,
            billing_interval: billingInterval,
          })

          const { error: paymentError } = await adminSupabase
            .from("payments")
            .insert(paymentData)

          if (paymentError) {
            console.error(`[SUCCESS CALLBACK] ✗ Error saving payment:`, paymentError)
            console.error(`[SUCCESS CALLBACK] Payment error details:`, JSON.stringify(paymentError, null, 2))
          } else {
            console.log(`[SUCCESS CALLBACK] ✓ Payment saved successfully: $${amountToStore} (USD) with discount_code: ${finalDiscountCode || "none"}`)
            
            // Check if it matches an affiliate
            if (finalDiscountCode) {
              const { data: affiliate } = await adminSupabase
                .from("affiliates")
                .select("id, name, discount_code")
                .eq("discount_code", finalDiscountCode)
                .eq("is_active", true)
                .single()
              
              if (affiliate) {
                console.log(`[SUCCESS CALLBACK] ✓ Affiliate commission will be calculated: ${affiliate.name} (${affiliate.discount_code})`)
              } else {
                console.log(`[SUCCESS CALLBACK] ⚠ No active affiliate found for discount_code: ${finalDiscountCode}`)
              }
            }
          }
        } else {
          console.log(`[SUCCESS CALLBACK] Payment already exists for subscription ${subscriptionId}`)
        }
      } else {
        console.warn(`[SUCCESS CALLBACK] ⚠ Cannot save payment - no amount found`)
      }
    } catch (paymentError: any) {
      console.error(`[SUCCESS CALLBACK] ✗ Error saving payment:`, paymentError)
      console.error(`[SUCCESS CALLBACK] Error stack:`, paymentError.stack)
      // Don't fail the callback if payment save fails
    }
    }

    // Always redirect to settings page with success params
    // Dodo Payments redirects here, we update database, then redirect to settings
    const redirectUrl = new URL("/settings", request.url)
    redirectUrl.searchParams.set("success", "true")
    redirectUrl.searchParams.set("subscription_id", subscriptionId)
    redirectUrl.searchParams.set("status", subscriptionStatus)
    if (wasInactive) redirectUrl.searchParams.set("reactivated", "1")

    console.log(`[SUCCESS CALLBACK] ✓ Database updated, redirecting to: ${redirectUrl.toString()}`)
    return NextResponse.redirect(redirectUrl.toString())
  } catch (error: any) {
    console.error("Error processing success callback:", error)
    return NextResponse.json(
      { error: error.message || "Failed to process success callback" },
      { status: 500 }
    )
  }
}
