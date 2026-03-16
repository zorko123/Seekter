import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import crypto from "crypto"
import { isUpgrade, isDowngrade } from "@/lib/subscription/plan-comparison"
import type { PlanId } from "@/lib/subscription/plans"
import { validateDiscountCode } from "@/lib/dodo-payments/discounts"
import { dodoPayments, isDodoTestMode } from "@/lib/dodo-payments/client"
import { getPlanFromProductId } from "@/lib/dodo-payments/products"

// Disable body parsing to get raw body for signature verification
export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Verify webhook signature from Dodo Payments (using Svix format)
 * Signature format: v1,<base64_signature>
 * - Signature is HMAC SHA-256 of: webhook-id.webhook-timestamp.payload
 * - Encoded as base64 (not hex)
 * - Secret may be base64 encoded (whsec_ format) or plain string
 */
function verifyWebhookSignature(
  payload: string,
  webhookId: string,
  webhookTimestamp: string,
  signature: string,
  secret: Buffer | string
): boolean {
  try {
    // Extract signature after "v1," prefix (Svix format)
    let signatureToVerify = signature
    if (signature.startsWith("v1,")) {
      signatureToVerify = signature.substring(3)
    }

    // Concatenate webhook-id, timestamp, and payload separated by "."
    const signedPayload = `${webhookId}.${webhookTimestamp}.${payload}`
    
    // Compute HMAC SHA-256 and encode as base64 (not hex)
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(signedPayload)
      .digest("base64")

    // Use constant-time comparison
    return crypto.timingSafeEqual(
      Buffer.from(signatureToVerify, "base64"),
      Buffer.from(expectedSignature, "base64")
    )
  } catch (error) {
    console.error("Error in verifyWebhookSignature:", error)
    return false
  }
}

export async function POST(request: NextRequest) {
  try {
    // Get webhook secret from environment
    let webhookSecret = process.env.DODO_PAYMENTS_WEBHOOK_KEY || ""

    if (!webhookSecret) {
      console.error("DODO_PAYMENTS_WEBHOOK_KEY is not set")
      return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 })
    }

    // Process webhook secret - Svix format uses "whsec_" prefix
    // The secret after "whsec_" is base64 encoded and needs to be decoded
    let signingSecret: Buffer
    if (webhookSecret.startsWith("whsec_")) {
      const base64Secret = webhookSecret.substring(6)
      try {
        signingSecret = Buffer.from(base64Secret, "base64")
        console.log("Decoded webhook secret from whsec_ format")
      } catch (error) {
        console.error("Failed to decode whsec_ secret, using as-is:", error)
        signingSecret = Buffer.from(webhookSecret, "utf8")
      }
    } else {
      // Try to decode as base64, if that fails use as UTF-8 string
      try {
        signingSecret = Buffer.from(webhookSecret, "base64")
        console.log("Using webhook secret as base64")
      } catch {
        signingSecret = Buffer.from(webhookSecret, "utf8")
        console.log("Using webhook secret as UTF-8 string")
      }
    }

    // Get raw body for signature verification
    const rawBody = await request.text()
    
    // Log all headers for debugging
    const allHeaders: Record<string, string> = {}
    request.headers.forEach((value, key) => {
      allHeaders[key] = value
    })
    console.log("Webhook headers received:", JSON.stringify(allHeaders, null, 2))
    
    // Get webhook headers - try different possible header names
    const signature = 
      request.headers.get("webhook-signature") || 
      request.headers.get("x-dodo-signature") ||
      request.headers.get("signature") ||
      ""
    const webhookId = 
      request.headers.get("webhook-id") || 
      request.headers.get("x-webhook-id") ||
      ""
    const webhookTimestamp = 
      request.headers.get("webhook-timestamp") || 
      request.headers.get("x-webhook-timestamp") ||
      ""

    console.log("Extracted headers:", {
      signature: signature ? `${signature.substring(0, 20)}...` : "missing",
      webhookId: webhookId || "missing",
      webhookTimestamp: webhookTimestamp || "missing",
      bodyLength: rawBody.length,
    })

    if (!signature) {
      console.error("Missing signature header. Available headers:", Object.keys(allHeaders))
      return NextResponse.json({ error: "Missing signature header" }, { status: 400 })
    }

    // If webhook-id or timestamp are missing, try to verify with just the signature
    // Some webhook implementations only send the signature
    if (!webhookId || !webhookTimestamp) {
      console.log("Missing webhook-id or timestamp, trying signature-only verification")
      // Try verifying with just the payload and signature
      try {
        // Extract signature after "v1," prefix if present
        let signatureToVerify = signature
        if (signature.startsWith("v1,")) {
          signatureToVerify = signature.substring(3)
        }
        
        const expectedSignature = crypto
          .createHmac("sha256", signingSecret)
          .update(rawBody)
          .digest("base64")
        
        if (crypto.timingSafeEqual(
          Buffer.from(signatureToVerify, "base64"),
          Buffer.from(expectedSignature, "base64")
        )) {
          console.log("Signature verified (simple method)")
        } else {
          console.error("Signature verification failed (simple method)")
          console.error("Expected (base64):", expectedSignature)
          console.error("Received (after v1,):", signatureToVerify)
          return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
        }
      } catch (error) {
        console.error("Error in simple signature verification:", error)
        return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
      }
    } else {
      // Verify webhook signature with full method
      if (!verifyWebhookSignature(rawBody, webhookId, webhookTimestamp, signature, signingSecret)) {
        console.error("Invalid webhook signature (full method)")
        // Log for debugging
        const signedPayload = `${webhookId}.${webhookTimestamp}.${rawBody}`
        const expectedSignature = crypto
          .createHmac("sha256", signingSecret)
          .update(signedPayload)
          .digest("base64")
        let signatureToVerify = signature
        if (signature.startsWith("v1,")) {
          signatureToVerify = signature.substring(3)
        }
        console.error("Expected signature (base64):", expectedSignature)
        console.error("Received signature (after v1,):", signatureToVerify)
        console.error("Full received signature:", signature)
        console.error("Secret length:", signingSecret.length, "Secret type:", signingSecret instanceof Buffer ? "Buffer" : "String")
        return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
      }
      console.log("Signature verified (full method)")
    }

    // Parse webhook payload
    const event = JSON.parse(rawBody)

    console.log("Dodo Payments webhook event:", event.type)

    // Get admin client for database updates
    const supabase = createAdminClient()

    // Handle different event types
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data
        
        // Log full session for debugging discount codes
        console.log("=== checkout.session.completed ===")
        console.log("Session ID:", session.id || session.session_id)
        console.log("Session metadata:", JSON.stringify(session.metadata, null, 2))
        console.log("Session discount:", JSON.stringify(session.discount, null, 2))
        console.log("Full session keys:", Object.keys(session))
        
        const userId = session.metadata?.user_id
        const planId = session.metadata?.plan_id
        const billingInterval = session.metadata?.billing_interval
        if (!userId || !planId || !billingInterval) {
          console.error("Missing metadata in checkout session (user_id, plan_id, billing_interval)", session)
          return NextResponse.json({ error: "Missing metadata" }, { status: 400 })
        }

        // Get customer and subscription IDs from session
        const customerId = session.customer_id || session.customer?.customer_id
        const subscriptionId = session.subscription_id
        const sessionId = session.id || session.session_id

        if (!customerId || !subscriptionId) {
          console.error("Missing customer_id or subscription_id in session", session)
          return NextResponse.json({ error: "Missing customer or subscription ID" }, { status: 400 })
        }

        // ============================================
        // DISCOUNT CODE TRACKING - COMPREHENSIVE LOGGING
        // ============================================
        console.log(`\n[DISCOUNT CODE TRACKING] ==========================================`)
        console.log(`[DISCOUNT CODE TRACKING] Starting discount code lookup process`)
        console.log(`[DISCOUNT CODE TRACKING] Session ID: ${sessionId}`)
        console.log(`[DISCOUNT CODE TRACKING] Subscription ID: ${subscriptionId}`)
        console.log(`[DISCOUNT CODE TRACKING] Customer ID: ${customerId}`)
        console.log(`[DISCOUNT CODE TRACKING] User ID: ${userId}`)

        // Retrieve discount code and referral code from checkout_sessions table
        // Dodo Payments doesn't include discount codes in webhook payloads
        let discountCode: string | null = null
        let referralCode: string | null = null
        
        // STEP 1: Try to get discount code from checkout_sessions by session_id
        console.log(`[DISCOUNT CODE TRACKING] STEP 1: Looking up checkout_sessions by session_id: ${sessionId}`)
        
        if (sessionId) {
          const { data: checkoutSession, error: checkoutSessionError } = await supabase
            .from("checkout_sessions")
            .select("discount_code, referral_code, user_id, dodo_session_id, created_at, dodo_subscription_id")
            .eq("dodo_session_id", sessionId)
            .single()

          if (checkoutSessionError) {
            console.error(`[DISCOUNT CODE TRACKING] ✗ Error fetching checkout session:`, checkoutSessionError)
            console.error(`[DISCOUNT CODE TRACKING] Error details:`, JSON.stringify(checkoutSessionError, null, 2))
          }

          if (checkoutSession) {
            discountCode = checkoutSession.discount_code
            referralCode = checkoutSession.referral_code
            console.log(`[DISCOUNT CODE TRACKING] ✓ Found checkout session in database:`)
            console.log(`[DISCOUNT CODE TRACKING]   - discount_code: ${discountCode || "NULL"}`)
            console.log(`[DISCOUNT CODE TRACKING]   - referral_code: ${referralCode || "NULL"}`)
            console.log(`[DISCOUNT CODE TRACKING]   - user_id: ${checkoutSession.user_id}`)
            console.log(`[DISCOUNT CODE TRACKING]   - session_id: ${checkoutSession.dodo_session_id}`)
            console.log(`[DISCOUNT CODE TRACKING]   - existing subscription_id: ${checkoutSession.dodo_subscription_id || "NULL"}`)
            
            // Update checkout_sessions with subscription_id for future lookups
            const { error: updateError } = await supabase
              .from("checkout_sessions")
              .update({
                dodo_subscription_id: subscriptionId,
                dodo_customer_id: customerId,
              })
              .eq("dodo_session_id", sessionId)
            
            if (updateError) {
              console.error(`[DISCOUNT CODE TRACKING] ✗ Error updating checkout_sessions:`, updateError)
          } else {
              console.log(`[DISCOUNT CODE TRACKING] ✓ Updated checkout_sessions with subscription_id`)
            }
          } else {
            console.log(`[DISCOUNT CODE TRACKING] ⚠ No checkout session found for session_id: ${sessionId}`)
            
            // STEP 2: Fallback - try to find by subscription_id
            console.log(`[DISCOUNT CODE TRACKING] STEP 2: Trying fallback lookup by subscription_id: ${subscriptionId}`)
            const { data: checkoutSessionBySub, error: subError } = await supabase
              .from("checkout_sessions")
              .select("discount_code, referral_code, user_id, dodo_session_id, dodo_subscription_id")
              .eq("dodo_subscription_id", subscriptionId)
              .single()
            
            if (subError) {
              console.log(`[DISCOUNT CODE TRACKING] ⚠ Error in fallback lookup:`, subError)
            }
            
            if (checkoutSessionBySub) {
              discountCode = checkoutSessionBySub.discount_code
              referralCode = checkoutSessionBySub.referral_code
              console.log(`[DISCOUNT CODE TRACKING] ✓ Found checkout session by subscription_id:`)
              console.log(`[DISCOUNT CODE TRACKING]   - discount_code: ${discountCode || "NULL"}`)
              console.log(`[DISCOUNT CODE TRACKING]   - referral_code: ${referralCode || "NULL"}`)
            } else {
              console.log(`[DISCOUNT CODE TRACKING] ⚠ No checkout session found by subscription_id either`)
            }
          }
        } else {
          console.log(`[DISCOUNT CODE TRACKING] ⚠ No session_id available to lookup checkout session`)
        }
        
        // STEP 3: Try to get discount code from subscription's discount_id
        console.log(`[DISCOUNT CODE TRACKING] STEP 3: Checking subscription for discount_id`)
        try {
          const subscription = await dodoPayments.subscriptions.retrieve(subscriptionId)
          console.log(`[DISCOUNT CODE TRACKING] Subscription details:`)
          console.log(`[DISCOUNT CODE TRACKING]   - subscription_id: ${subscriptionId}`)
          console.log(`[DISCOUNT CODE TRACKING]   - discount_id: ${subscription.discount_id || "NULL"}`)
          console.log(`[DISCOUNT CODE TRACKING]   - status: ${subscription.status}`)
          console.log(`[DISCOUNT CODE TRACKING]   - product_id: ${subscription.product_id}`)
          
          if (subscription.discount_id) {
            console.log(`[DISCOUNT CODE TRACKING] ✓ Subscription has discount_id: ${subscription.discount_id}`)
            try {
              const discount = await dodoPayments.discounts.retrieve(subscription.discount_id)
              const discountCodeFromSubscription = discount.code || null
              console.log(`[DISCOUNT CODE TRACKING] ✓ Retrieved discount from Dodo Payments:`)
              console.log(`[DISCOUNT CODE TRACKING]   - discount_id: ${subscription.discount_id}`)
              console.log(`[DISCOUNT CODE TRACKING]   - discount_code: ${discountCodeFromSubscription || "NULL"}`)
              console.log(`[DISCOUNT CODE TRACKING]   - discount_type: ${discount.type || "NULL"}`)
              console.log(`[DISCOUNT CODE TRACKING]   - discount_amount: ${discount.amount || "NULL"} ${discount.type === "percentage" ? `(${discount.amount ? (discount.amount / 100).toFixed(1) : 0}% - amount is in basis points, 2000 = 20%)` : ""}`)
              
              // If we found a discount code from subscription but not from checkout_sessions, use it
              if (discountCodeFromSubscription && !discountCode) {
                console.log(`[DISCOUNT CODE TRACKING] ⚠ Using discount code from subscription (not in checkout_sessions)`)
                discountCode = discountCodeFromSubscription
                
                // Update checkout_sessions with the discount code from subscription
                if (sessionId) {
                  const { error: updateDiscountError } = await supabase
                    .from("checkout_sessions")
                    .update({ discount_code: discountCode })
                    .eq("dodo_session_id", sessionId)
                  
                  if (updateDiscountError) {
                    console.error(`[DISCOUNT CODE TRACKING] ✗ Error updating discount_code:`, updateDiscountError)
                  } else {
                    console.log(`[DISCOUNT CODE TRACKING] ✓ Updated checkout_sessions with discount_code from subscription`)
                  }
                }
              } else if (discountCodeFromSubscription && discountCode && discountCodeFromSubscription !== discountCode) {
                console.log(`[DISCOUNT CODE TRACKING] ⚠ WARNING: Discount code mismatch!`)
                console.log(`[DISCOUNT CODE TRACKING]   - From checkout_sessions: ${discountCode}`)
                console.log(`[DISCOUNT CODE TRACKING]   - From subscription: ${discountCodeFromSubscription}`)
                console.log(`[DISCOUNT CODE TRACKING]   - Using subscription discount code (more reliable)`)
                discountCode = discountCodeFromSubscription
              } else if (discountCodeFromSubscription === discountCode) {
                console.log(`[DISCOUNT CODE TRACKING] ✓ Discount codes match between checkout_sessions and subscription`)
              }
            } catch (discountError: any) {
              console.error(`[DISCOUNT CODE TRACKING] ✗ Error fetching discount details:`, discountError)
              console.error(`[DISCOUNT CODE TRACKING] Error message:`, discountError.message)
            }
          } else {
            console.log(`[DISCOUNT CODE TRACKING] ⚠ Subscription does NOT have discount_id`)
          }
        } catch (subError: any) {
          console.error(`[DISCOUNT CODE TRACKING] ✗ Error fetching subscription:`, subError)
          console.error(`[DISCOUNT CODE TRACKING] Error message:`, subError.message)
        }
        
        // STEP 4: Final discount code status
        console.log(`[DISCOUNT CODE TRACKING] STEP 4: Final discount code status`)
        console.log(`[DISCOUNT CODE TRACKING]   - Final discount_code: ${discountCode || "NULL"}`)
        console.log(`[DISCOUNT CODE TRACKING]   - Final referral_code: ${referralCode || "NULL"}`)
        
        if (discountCode) {
          console.log(`[DISCOUNT CODE TRACKING] ✓ Discount code will be saved with payment: ${discountCode}`)
        } else {
          console.log(`[DISCOUNT CODE TRACKING] ⚠ NO DISCOUNT CODE FOUND - payment will be saved without discount_code`)
        }
        console.log(`[DISCOUNT CODE TRACKING] ==========================================\n`)

        // CRITICAL: Ensure discount is attached to the subscription itself
        // The discount must live on the subscription, not just checkout
        // This ensures "Upgrade Now" will use the discount when change-plan is called
        if (discountCode && subscriptionId) {
          try {
            // First, check if subscription already has a discount
            const currentSubscription = await dodoPayments.subscriptions.retrieve(subscriptionId)
            
            if (!currentSubscription.discount_id) {
              // Subscription doesn't have discount - we need to attach it
              console.log(`Subscription ${subscriptionId} doesn't have discount - attaching discount code ${discountCode}`)
              
              // Use new discount validation endpoint
              const validation = await validateDiscountCode(discountCode)
              
              if (validation.valid && validation.discountId) {
                  // Attach discount to subscription
                  await dodoPayments.subscriptions.update(subscriptionId, {
                  discount_id: validation.discountId,
                  } as any)
                console.log(`✓ Attached discount_id ${validation.discountId} (code: ${discountCode}) to subscription ${subscriptionId}`)
                  
                  // Verify it was attached
                  const updatedSubscription = await dodoPayments.subscriptions.retrieve(subscriptionId)
                if (updatedSubscription.discount_id === validation.discountId) {
                    console.log(`✓ Verified discount is now on subscription`)
                  } else {
                    console.log(`⚠ WARNING: Discount not found on subscription after update`)
                  }
                } else {
                // Handle validation errors
                if (validation.error === "not_found") {
                  console.log(`⚠ Discount code ${discountCode} not found or soft-deleted`)
                } else if (validation.error === "expired") {
                  console.log(`⚠ Discount code ${discountCode} has expired`)
                } else if (validation.error === "limit_exceeded") {
                  console.log(`⚠ Discount code ${discountCode} usage limit exceeded`)
              } else {
                  console.log(`⚠ Discount code ${discountCode} validation failed: ${validation.error || "unknown error"}`)
                }
              }
            } else {
              console.log(`✓ Subscription already has discount_id ${currentSubscription.discount_id}`)
            }
          } catch (error) {
            console.error("Error attaching discount to subscription:", error)
            // Don't fail the webhook - discount might already be there or will be applied later
          }
        }

        // Starter has 3-day trial in Dodo; set trial_end_date from subscription
        let trialEndDate: string | null = null
        try {
          const subscription = await dodoPayments.subscriptions.retrieve(subscriptionId)
          if (planId === "starter" && subscription.next_billing_date) {
            const nextBilling = new Date(subscription.next_billing_date)
            const created = subscription.created_at ? new Date(subscription.created_at) : new Date()
            const now = new Date()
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
          if (planId === "growth" || planId === "business") trialEndDate = null
        } catch (error) {
          console.error("Error fetching subscription for trial check:", error)
          if (planId === "growth" || planId === "business") trialEndDate = null
        }

        const { data: existingProfile } = await supabase
          .from("user_profiles")
          .select("has_ever_had_paid_subscription, subscription_status")
          .eq("user_id", userId)
          .single()

        const wasExpiredOrCancelled = existingProfile?.subscription_status === "expired" || existingProfile?.subscription_status === "cancelled"
        const isStarterTrial = planId === "starter" && !!trialEndDate
        const updateData: any = {
          subscription_status: "active",
          dodo_customer_id: customerId,
          dodo_subscription_id: subscriptionId,
          usage_reset_date: new Date().toISOString(),
          subscription_type: planId,
          current_plan_id: planId,
          billing_interval: billingInterval,
          has_ever_had_paid_subscription: !isStarterTrial,
          trial_end_date: (planId === "starter" && trialEndDate && !existingProfile?.has_ever_had_paid_subscription) ? trialEndDate : null,
          website_scans_used: 0,
          website_leads_used: 0,
          client_scans_used: 0,
          client_leads_used: 0,
          ai_insights_used: 0,
        }
        if (planId === "growth" || planId === "business") updateData.trial_end_date = null

        const { error: updateError } = await supabase
          .from("user_profiles")
          .update(updateData)
          .eq("user_id", userId)

        if (updateError) {
          console.error("Error updating user profile:", updateError)
          return NextResponse.json({ error: "Failed to update user profile" }, { status: 500 })
        }

        // Admin notification when user resubscribes after being expired/cancelled
        if (wasExpiredOrCancelled) {
          try {
            const adminSupabase = createAdminClient()
            let userLabel = "Unknown user"
            try {
              const { data: authUser } = await adminSupabase.auth.admin.getUserById(userId)
              if (authUser?.user?.email) userLabel = authUser.user.email
              else userLabel = userId
            } catch (_) {
              userLabel = userId
            }
            const planLabel = planId === "early_adopter" ? "Early Adopter" : planId === "starter" ? "Starter" : planId === "growth" ? "Growth" : planId === "business" ? "Business" : planId ?? "Unknown"
            const trialSuffix = isStarterTrial ? " (trial)" : ""
            await adminSupabase.from("notifications").insert({
              type: "plan_change",
              title: `${userLabel} resubscribed to ${planLabel}`,
              description: `User reactivated subscription: ${planLabel}${trialSuffix}${billingInterval ? ` (${billingInterval})` : ""}.`,
              read: false,
            })
          } catch (notifErr) {
            console.error("Failed to create resubscription notification:", notifErr)
          }
        } else {
          // Admin notification: first-time or new subscription (user bought a plan)
          try {
            const adminSupabase = createAdminClient()
            let userLabel = "Unknown user"
            try {
              const { data: authUser } = await adminSupabase.auth.admin.getUserById(userId)
              if (authUser?.user?.email) userLabel = authUser.user.email
              else userLabel = userId
            } catch (_) {
              userLabel = userId
            }
            const planLabel = planId === "early_adopter" ? "Early Adopter" : planId === "starter" ? "Starter" : planId === "growth" ? "Growth" : planId === "business" ? "Business" : planId ?? "Unknown"
            await adminSupabase.from("notifications").insert({
              type: "plan_change",
              title: `${userLabel} bought ${planLabel} (${billingInterval ?? "—"})`,
              description: `New subscription: ${planLabel}, billed ${billingInterval ?? "—"}.`,
              read: false,
            })
          } catch (notifErr) {
            console.error("Failed to create new-subscription notification:", notifErr)
          }
        }

        // Save payment to payments table (skip when still in trial - no charge yet)
        if (!trialEndDate) {
        try {
          // Prefer settlement amount (USD) for Adaptive Currency so we never store MYR/etc as USD
          let amountPaid: number | null = null
          let currencyToStore = (session as { currency?: string }).currency || "USD"
          const sessionPaymentId = (session as { payment_id?: string }).payment_id
          if (sessionPaymentId) {
            try {
              const payment = await dodoPayments.payments.retrieve(sessionPaymentId)
              const pay = payment as { settlement_amount?: number; settlement_currency?: string }
              if (pay.settlement_amount != null && pay.settlement_currency === "USD") {
                amountPaid = parseFloat(pay.settlement_amount.toString()) / 100
                currencyToStore = "USD"
                console.log(`[AFFILIATE DEBUG] Using settlement amount (USD): $${amountPaid}`)
              }
            } catch (err) {
              console.warn(`[AFFILIATE DEBUG] Could not fetch payment for settlement:`, err)
            }
          }
          if (amountPaid == null) {
            if ((session as { amount_subtotal?: string }).amount_subtotal) {
              amountPaid = parseFloat((session as { amount_subtotal: string }).amount_subtotal) / 100
              console.log(`[AFFILIATE DEBUG] Using amount_subtotal: $${amountPaid}`)
            } else if ((session as { amount_total?: string }).amount_total) {
              amountPaid = parseFloat((session as { amount_total: string }).amount_total) / 100
              console.log(`[AFFILIATE DEBUG] Using amount_total: $${amountPaid}`)
            } else if ((session as { amount?: string }).amount) {
              amountPaid = parseFloat((session as { amount: string }).amount) / 100
              console.log(`[AFFILIATE DEBUG] Using amount: $${amountPaid}`)
            }
            const sessionCurrency = (session as { currency?: string }).currency || ""
            if (amountPaid != null && sessionCurrency !== "USD" && sessionCurrency !== "") {
              const { PLANS, getDisplayAmount } = await import("@/lib/subscription/plans")
              const planKey = planId as "starter" | "growth" | "business"
              const plan = PLANS[planKey]
              if (plan) {
                const planPrice = billingInterval === "yearly" ? plan.yearlyPrice : plan.monthlyPrice
                amountPaid = getDisplayAmount(amountPaid, planId, billingInterval)
                if (amountPaid > planPrice) amountPaid = planPrice
                currencyToStore = "USD"
                console.log(`[AFFILIATE DEBUG] Non-USD session (${sessionCurrency}); capping to plan price (USD): $${amountPaid}`)
              }
            }
          }
          const amountOriginal = (session as { amount?: string }).amount
            ? parseFloat((session as { amount: string }).amount) / 100
            : amountPaid

          // CRITICAL: If discountCode is still null, try to get it from the subscription's discount_id
          // This ensures we capture the discount code even if checkout_sessions wasn't updated yet
          if (!discountCode && subscriptionId) {
            try {
              const subscription = await dodoPayments.subscriptions.retrieve(subscriptionId)
              if (subscription.discount_id) {
                const discount = await dodoPayments.discounts.retrieve(subscription.discount_id)
                discountCode = discount.code || null
                console.log(`[AFFILIATE DEBUG] Retrieved discount_code from subscription discount_id: ${discountCode || "none"}`)
              }
            } catch (error) {
              console.error(`[AFFILIATE DEBUG] Error fetching discount from subscription:`, error)
            }
          }

          // Only save payment if we have an amount; cap at plan price for wrong-currency safety
          if (amountPaid !== null && amountPaid > 0) {
            const { PLANS, getDisplayAmount } = await import("@/lib/subscription/plans")
            const amountToStore = getDisplayAmount(amountPaid, planId, billingInterval)
            let finalAmountOriginal = amountOriginal || amountToStore
            if (discountCode && amountToStore && amountOriginal && amountOriginal > amountToStore) {
              finalAmountOriginal = amountOriginal
            } else if (!amountOriginal || amountOriginal === amountToStore) {
              const planKey = planId as "starter" | "growth" | "business"
              const plan = PLANS[planKey]
              if (plan) {
                finalAmountOriginal = billingInterval === "yearly" ? plan.yearlyPrice : plan.monthlyPrice
              }
            }
            const paymentData = {
              user_id: userId,
              dodo_customer_id: customerId,
              dodo_subscription_id: subscriptionId,
              dodo_checkout_session_id: session.id || session.session_id || null,
              dodo_payment_id: session.payment_id || null,
              amount_paid: amountToStore,
              amount_original: finalAmountOriginal,
              currency: currencyToStore,
              plan_id: planId,
              billing_interval: billingInterval,
              discount_code: discountCode,
              referral_code: referralCode,
              payment_status: 'completed',
              payment_date: session.created_at || new Date().toISOString(),
            }
            
            console.log(`[AFFILIATE DEBUG] Payment data with all fields:`)
            console.log(`  - amount_original (full price): $${finalAmountOriginal}`)
            console.log(`  - amount_paid (stored): $${amountToStore}`)
            console.log(`  - currency: ${paymentData.currency}`)
            console.log(`  - dodo_checkout_session_id: ${paymentData.dodo_checkout_session_id || "none"}`)
            console.log(`  - dodo_payment_id: ${paymentData.dodo_payment_id || "none"}`)
            console.log(`  - referral_code: ${paymentData.referral_code || "none"}`)

            console.log(`[AFFILIATE DEBUG] Saving payment to database:`)
            console.log(`  - user_id: ${userId}`)
            console.log(`  - amount_paid: $${amountToStore}`)
            console.log(`  - discount_code: ${discountCode || "none"}`)
            console.log(`  - referral_code: ${referralCode || "none"}`)
            console.log(`  - plan_id: ${planId}`)
            console.log(`  - billing_interval: ${billingInterval}`)
            console.log(`  - dodo_subscription_id: ${subscriptionId}`)

            const { error: paymentError } = await supabase
              .from("payments")
              .insert(paymentData)

            if (paymentError) {
              console.error(`[WEBHOOK PAYMENT SAVE] ✗ Error saving payment:`, paymentError)
            } else {
              console.log(`[WEBHOOK PAYMENT SAVE] ✓ checkout.session.completed → payment saved: subscription_id=${subscriptionId}, user_id=${userId}, amount_paid=$${amountToStore} (USD), discount_code=${discountCode ?? "none"}, plan=${planId} ${billingInterval}`)
              console.log(`[AFFILIATE DEBUG] ✓ Payment saved successfully: $${amountToStore} for user ${userId} (${planId} ${billingInterval})${discountCode ? ` with discount code: ${discountCode}` : ""}`)
              
              // Check if discount code matches an affiliate
              if (discountCode) {
                const { data: affiliate } = await supabase
                  .from("affiliates")
                  .select("id, name, discount_code")
                  .eq("discount_code", discountCode)
                  .eq("is_active", true)
                  .single()
                
                if (affiliate) {
                  console.log(`[AFFILIATE DEBUG] ✓ Found matching affiliate:`)
                  console.log(`  - affiliate_id: ${affiliate.id}`)
                  console.log(`  - affiliate_name: ${affiliate.name}`)
                  console.log(`  - discount_code: ${affiliate.discount_code}`)
                  console.log(`  - payment_amount: $${amountToStore}`)
                  console.log(`[AFFILIATE DEBUG] Commission will be calculated when viewing affiliate stats`)
                } else {
                  console.log(`[AFFILIATE DEBUG] ⚠ No active affiliate found for discount_code: ${discountCode}`)
                }
              } else {
                console.log(`[AFFILIATE DEBUG] No discount code - no affiliate commission`)
              }
            }
          } else {
            console.warn(`No payment amount found in session for user ${userId}`)
          }
        } catch (paymentError) {
          console.error("Error processing payment data:", paymentError)
          // Don't fail the webhook if payment processing fails
        }
        }

        console.log(`Subscription activated for user ${userId}: ${planId} (${billingInterval ?? "n/a"})`)
        break
      }

      case "subscription.updated":
      case "subscription.plan_changed": {
        const subscription = event.data
        const subscriptionId = (subscription as { id?: string }).id || subscription.subscription_id

        if (!subscriptionId) {
          console.error("Missing subscription ID in event", subscription)
          return NextResponse.json({ error: "Missing subscription ID" }, { status: 400 })
        }

        const status = subscription.status
        const productId = subscription.product_id

        // Try to determine plan from product_id
        let planId: string | null = null
        let billingInterval: string | null = null
        if (productId) {
          const planInfo = getPlanFromProductId(productId)
          if (planInfo) {
            planId = planInfo.planId
            billingInterval = planInfo.interval
          }
        }

        // Check if this is a plan change by comparing with current subscription_type; need cancellation_scheduled_at for revoke/schedule detection
        const { data: currentProfile } = await supabase
          .from("user_profiles")
          .select("subscription_type, subscription_status, pending_downgrade_to, has_ever_had_paid_subscription, cancellation_scheduled_at")
          .eq("dodo_subscription_id", subscriptionId)
          .single()

        const isPlanChange = currentProfile && planId && currentProfile.subscription_type !== planId

        // Determine if this is an upgrade or downgrade
        const planUpgrade = currentProfile && planId 
          ? isUpgrade(currentProfile.subscription_type as PlanId, planId as PlanId)
          : false
        const planDowngrade = currentProfile && planId
          ? isDowngrade(currentProfile.subscription_type as PlanId, planId as PlanId)
          : false

        // Update subscription status and plan
        // Map Dodo Payments status to our status values: active, on_hold, cancelled, expired, pending.
        // We represent \"scheduled for cancellation\" as active + cancellation_scheduled_at set (DB constraint
        // does not allow a separate scheduled_for_cancellation enum value).
        const cancelAtNextBilling = (subscription as { cancel_at_next_billing_date?: boolean }).cancel_at_next_billing_date === true
        const nextBillingDate = (subscription as { next_billing_date?: string }).next_billing_date
        const cancellationDate = (subscription as { cancellation_date?: string }).cancellation_date

        let mappedStatus: "active" | "on_hold" | "cancelled" | "expired" | "pending" = "active"
        if (status === "active") {
          mappedStatus = "active"
        } else if (status === "on_hold" || status === "on hold") {
          mappedStatus = "on_hold"
        } else if (status === "cancelled" || status === "canceled") {
          mappedStatus = "cancelled"
        } else if (status === "expired") {
          mappedStatus = "expired"
        } else if (status === "pending") {
          mappedStatus = "pending"
        } else {
          mappedStatus = "expired"
        }

        const isSchedulingCancellation = cancelAtNextBilling && status === "active"
        const wasScheduledForCancellation = !!currentProfile?.cancellation_scheduled_at
        const isRevoke = wasScheduledForCancellation && status === "active" && !cancelAtNextBilling

        const updateData: any = {
          subscription_status: mappedStatus,
        }
        // Never set has_ever_had_paid in subscription.updated – checkout and payment webhooks set it when they pay.
        // This prevents revoke (or a second webhook run after we cleared cancellation_scheduled_at) from overwriting trial.
        if (isSchedulingCancellation) {
          const at = nextBillingDate || cancellationDate
          if (at) updateData.cancellation_scheduled_at = at
        } else {
          updateData.cancellation_scheduled_at = null
        }

        // When cancelling, expiring, scheduling cancellation, or revoking: do NOT overwrite plan/trial/paid state
        const isCancellingOrExpiring = mappedStatus === "cancelled" || mappedStatus === "expired"
        if (!isCancellingOrExpiring && !isSchedulingCancellation && !isRevoke && planId) {
          if (planUpgrade) {
            updateData.subscription_type = planId
            updateData.current_plan_id = planId
            updateData.pending_downgrade_to = null
            updateData.pending_downgrade_interval = null
            updateData.pending_billing_interval = null
            updateData.pending_upgrade_to = null
            updateData.pending_upgrade_interval = null
          } else if (planDowngrade) {
            updateData.subscription_type = planId
            updateData.current_plan_id = planId
            updateData.pending_downgrade_to = null
            updateData.pending_downgrade_interval = null
            updateData.pending_billing_interval = null
            updateData.pending_upgrade_to = null
            updateData.pending_upgrade_interval = null
          } else {
            updateData.subscription_type = planId
            updateData.current_plan_id = planId
            updateData.pending_downgrade_to = null
            updateData.pending_downgrade_interval = null
            updateData.pending_billing_interval = null
            updateData.pending_upgrade_to = null
            updateData.pending_upgrade_interval = null
          }
        }
        if (billingInterval && !isSchedulingCancellation && !isRevoke) {
          updateData.billing_interval = billingInterval
          updateData.pending_billing_interval = null
        }
        if (nextBillingDate != null) {
          updateData.next_billing_date = nextBillingDate
        }
        if (isCancellingOrExpiring) {
          updateData.next_billing_date = null
        }
        if (!isCancellingOrExpiring && !isSchedulingCancellation && !isRevoke && (isPlanChange || (currentProfile && planId && currentProfile.subscription_type === planId))) {
          updateData.last_plan_change_at = new Date().toISOString()
        }

        // ONLY Starter plan can have a trial period. When scheduling cancellation or revoking, do NOT touch trial or has_ever_had_paid.
        if (planId === "starter" && !isSchedulingCancellation && !isRevoke) {
          const { data: profile } = await supabase
            .from("user_profiles")
            .select("has_ever_had_paid_subscription, trial_end_date, last_plan_change_at")
            .eq("dodo_subscription_id", subscriptionId)
            .single()

          // Check if trial_end_date was just cleared (within last 10 minutes)
          const wasJustCleared = profile?.trial_end_date === null && 
                                 profile?.last_plan_change_at &&
                                 (new Date().getTime() - new Date(profile.last_plan_change_at).getTime()) < 10 * 60 * 1000

          if (wasJustCleared || profile?.has_ever_had_paid_subscription) {
            updateData.trial_end_date = null
          } else if (!profile?.has_ever_had_paid_subscription && subscription.next_billing_date) {
            const nextBilling = new Date(subscription.next_billing_date)
            const created = subscription.created_at ? new Date(subscription.created_at) : new Date()
            const now = new Date()
            if (nextBilling > now) {
              const daysUntilBilling = Math.ceil((nextBilling.getTime() - created.getTime()) / (1000 * 60 * 60 * 24))
              if (daysUntilBilling >= 2 && daysUntilBilling <= 4) {
                updateData.trial_end_date = subscription.next_billing_date
              } else {
                const trialEnd = new Date(created)
                trialEnd.setDate(trialEnd.getDate() + 3)
                updateData.trial_end_date = trialEnd.toISOString()
              }
            } else {
              updateData.trial_end_date = null
            }
          } else {
            updateData.trial_end_date = null
          }
        } else if (planId !== "starter") {
          updateData.trial_end_date = null
        }
        // When isSchedulingCancellation on starter: do not add trial_end_date or has_ever_had_paid to updateData – leave existing values

        const { error: updateError } = await supabase
          .from("user_profiles")
          .update(updateData)
          .eq("dodo_subscription_id", subscriptionId)

        if (updateError) {
          console.error("Error updating subscription status:", updateError)
          return NextResponse.json({ error: "Failed to update subscription" }, { status: 500 })
        }

        // Admin notification when user scheduled cancellation (via Dodo portal or app)
        if (isSchedulingCancellation) {
          try {
            const adminSupabase = createAdminClient()
            const { data: profile } = await adminSupabase
              .from("user_profiles")
              .select("user_id")
              .eq("dodo_subscription_id", subscriptionId)
              .single()
            const cancelAt = nextBillingDate || cancellationDate
            const dateStr = cancelAt
              ? new Date(cancelAt).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
              : "—"
            let userLabel = "Unknown user"
            if (profile?.user_id) {
              try {
                const { data: authUser } = await adminSupabase.auth.admin.getUserById(profile.user_id)
                if (authUser?.user?.email) userLabel = authUser.user.email
                else userLabel = profile.user_id
              } catch (_) {
                userLabel = profile.user_id
              }
            }
            await adminSupabase.from("notifications").insert({
              type: "plan_change",
              title: `${userLabel} scheduled for cancellation`,
              description: `Cancellation Date: ${dateStr}`,
              read: false,
            })
          } catch (notifErr) {
            console.error("Failed to create scheduled cancellation notification:", notifErr)
          }
        }

        // Admin notification when user revokes cancellation (Dodo: cancel_at_next_billing_date set back to false)
        if (isRevoke) {
          try {
            const adminSupabase = createAdminClient()
            const { data: profile } = await adminSupabase
              .from("user_profiles")
              .select("user_id")
              .eq("dodo_subscription_id", subscriptionId)
              .single()
            let userLabel = "Unknown user"
            if (profile?.user_id) {
              try {
                const { data: authUser } = await adminSupabase.auth.admin.getUserById(profile.user_id)
                if (authUser?.user?.email) userLabel = authUser.user.email
                else userLabel = profile.user_id
              } catch (_) {
                userLabel = profile.user_id
              }
            }
            await adminSupabase.from("notifications").insert({
              type: "plan_change",
              title: `${userLabel} revoked cancellation`,
              description: "User revoked their scheduled cancellation; subscription is active again.",
              read: false,
            })
          } catch (notifErr) {
            console.error("Failed to create revoke cancellation notification:", notifErr)
          }
        }

        // Admin notification only for upgrades. Downgrades are notified from change-plan API to avoid
        // spurious "User downgraded" during upgrade transitions (Dodo can send plan_changed with lower product first).
        if (planId && currentProfile?.has_ever_had_paid_subscription && planUpgrade) {
          try {
            const adminSupabase = createAdminClient()
            const { data: profile } = await adminSupabase
              .from("user_profiles")
              .select("user_id")
              .eq("dodo_subscription_id", subscriptionId)
              .single()
            let userEmail = "User"
            if (profile?.user_id) {
              const { data: authUser } = await adminSupabase.auth.admin.getUserById(profile.user_id)
              if (authUser?.user?.email) userEmail = authUser.user.email
            }
            const fromLabel = currentProfile?.subscription_type === "early_adopter" ? "Early Adopter" : currentProfile?.subscription_type === "starter" ? "Starter" : currentProfile?.subscription_type === "growth" ? "Growth" : currentProfile?.subscription_type === "business" ? "Business" : currentProfile?.subscription_type || "—"
            const toLabel = planId === "early_adopter" ? "Early Adopter" : planId === "starter" ? "Starter" : planId === "growth" ? "Growth" : planId === "business" ? "Business" : planId
            await adminSupabase.from("notifications").insert({
              type: "plan_change",
              title: `${userEmail} upgraded: ${fromLabel} → ${toLabel}`,
              description: `User upgraded plan to ${toLabel}${billingInterval ? ` (${billingInterval})` : ""}.`,
              read: false,
            })
          } catch (notifErr) {
            console.error("Failed to create plan switch notification:", notifErr)
          }
        }

        console.log(`Subscription ${subscriptionId} updated to status: ${status}, plan: ${planId || "unknown"}`)
        break
      }

      case "subscription.cancelled": {
        // Fires when: (1) user clicks "Cancel now" in Dodo portal, or (2) the scheduled period ends (after cancel_at_next_billing_date).
        const subscription = event.data
        const subscriptionId = (subscription as { id?: string }).id || subscription.subscription_id

        if (!subscriptionId) {
          console.error("Missing subscription ID in event", subscription)
          return NextResponse.json({ error: "Missing subscription ID" }, { status: 400 })
        }

        // Update subscription status to cancelled and clear scheduled date
        const { error: updateError } = await supabase
          .from("user_profiles")
          .update({
            subscription_status: "cancelled",
            cancellation_scheduled_at: null,
            next_billing_date: null,
          })
          .eq("dodo_subscription_id", subscriptionId)

        if (updateError) {
          console.error("Error cancelling subscription:", updateError)
          return NextResponse.json({ error: "Failed to cancel subscription" }, { status: 500 })
        }

        try {
          const adminSupabase = createAdminClient()
          const { data: profile } = await adminSupabase.from("user_profiles").select("user_id").eq("dodo_subscription_id", subscriptionId).single()
          let userLabel = "Unknown user"
          if (profile?.user_id) {
            try {
              const { data: authUser } = await adminSupabase.auth.admin.getUserById(profile.user_id)
              if (authUser?.user?.email) userLabel = authUser.user.email
              else userLabel = profile.user_id
            } catch (_) {
              userLabel = profile.user_id
            }
          }
          await adminSupabase.from("notifications").insert({
            type: "plan_change",
            title: `${userLabel} cancelled subscription`,
            description: "User cancelled their subscription immediately (cancel now).",
            read: false,
          })
        } catch (notifErr) {
          console.error("Failed to create cancel notification:", notifErr)
        }

        console.log(`Subscription ${subscriptionId} cancelled`)
        break
      }

      case "subscription.expired": {
        // Fires when the subscription period ends without renewal: e.g. trial ends and card not charged, or paid period ends after scheduled cancel.
        const subscription = event.data
        const subscriptionId = (subscription as { id?: string }).id || subscription.subscription_id

        if (!subscriptionId) {
          console.error("Missing subscription ID in event", subscription)
          return NextResponse.json({ error: "Missing subscription ID" }, { status: 400 })
        }

        // Update subscription status to expired and clear scheduled date
        const { error: updateError } = await supabase
          .from("user_profiles")
          .update({
            subscription_status: "expired",
            cancellation_scheduled_at: null,
            next_billing_date: null,
          })
          .eq("dodo_subscription_id", subscriptionId)

        if (updateError) {
          console.error("Error expiring subscription:", updateError)
          return NextResponse.json({ error: "Failed to expire subscription" }, { status: 500 })
        }

        console.log(`Subscription ${subscriptionId} expired - user will be redirected to pricing on next access`)
        break
      }
      
      case "subscription.past_due":
      case "subscription.on_hold": {
        const subscription = event.data
        const subscriptionId = (subscription as { id?: string }).id || subscription.subscription_id

        if (!subscriptionId) {
          console.error("Missing subscription ID in event", subscription)
          return NextResponse.json({ error: "Missing subscription ID" }, { status: 400 })
        }

        // Update subscription status to on_hold (Dodo Payments uses on_hold for failed payments – e.g. card has no funds)
        const { error: updateError } = await supabase
          .from("user_profiles")
          .update({
            subscription_status: "on_hold",
          })
          .eq("dodo_subscription_id", subscriptionId)

        if (updateError) {
          console.error("Error updating subscription to on_hold:", updateError)
          return NextResponse.json({ error: "Failed to update subscription" }, { status: 500 })
        }

        try {
          const adminSupabase = createAdminClient()
          const { data: profile } = await adminSupabase.from("user_profiles").select("user_id").eq("dodo_subscription_id", subscriptionId).single()
          let userLabel = "Unknown user"
          if (profile?.user_id) {
            try {
              const { data: authUser } = await adminSupabase.auth.admin.getUserById(profile.user_id)
              if (authUser?.user?.email) userLabel = authUser.user.email
              else userLabel = profile.user_id
            } catch (_) {
              userLabel = profile.user_id
            }
          }
          await adminSupabase.from("notifications").insert({
            type: "plan_change",
            title: `${userLabel}'s subscription is on hold`,
            description: "Payment failed (e.g. card declined or insufficient funds). User must update payment method to reactivate.",
            read: false,
          })
        } catch (notifErr) {
          console.error("Failed to create on_hold notification:", notifErr)
        }

        console.log(`Subscription ${subscriptionId} is on_hold - payment failed, user must update payment method to reactivate`)
        break
      }

      case "subscription.active": {
        // Handle subscription becoming active (usually after initial payment or payment method update)
        // This reactivates subscriptions that were on_hold
        const subscription = event.data
        const subscriptionId = (subscription as { id?: string }).id || subscription.subscription_id

        if (!subscriptionId) {
          console.log(`No subscription_id in subscription.active event, skipping`)
          break
        }

        // Get user profile
        const { data: profile } = await supabase
          .from("user_profiles")
          .select("user_id, subscription_type, billing_interval, dodo_customer_id, subscription_status")
          .eq("dodo_subscription_id", subscriptionId)
          .single()

        if (!profile) {
          console.log(`No profile found for subscription ${subscriptionId} in subscription.active`)
          break
        }

        // Update subscription status to active
        const { error: updateError } = await supabase
          .from("user_profiles")
          .update({ subscription_status: "active" })
          .eq("dodo_subscription_id", subscriptionId)

        if (updateError) {
          console.error("Error updating subscription status to active:", updateError)
        } else {
          console.log(`Subscription ${subscriptionId} marked as active`)
          // Notification when they were on_hold and have now reactivated (e.g. updated payment method and were charged)
          if (profile.subscription_status === "on_hold") {
            try {
              const adminSupabase = createAdminClient()
              let userLabel = "Unknown user"
              if (profile.user_id) {
                try {
                  const { data: authUser } = await adminSupabase.auth.admin.getUserById(profile.user_id)
                  if (authUser?.user?.email) userLabel = authUser.user.email
                  else userLabel = profile.user_id
                } catch (_) {
                  userLabel = profile.user_id
                }
              }
              await adminSupabase.from("notifications").insert({
                type: "plan_change",
                title: `${userLabel}'s subscription is active again`,
                description: "User updated payment method and was charged successfully; subscription reactivated.",
                read: false,
              })
            } catch (notifErr) {
              console.error("Failed to create reactivation notification:", notifErr)
            }
          }
        }

        break
      }

      case "payment.succeeded":
      case "invoice.paid":
      case "subscription.renewed": {
        // Handle recurring subscription payments
        // Note: subscription.renewed can fire for initial payments too, so we need to check if it's actually a renewal
        const payment = event.data
        const subscriptionId = payment.subscription_id || payment.subscription?.id
        const paymentDiscountId = payment.discount_id ?? null

        if (!subscriptionId) {
          console.log(`No subscription_id in ${event.type} event, skipping payment record`)
          break
        }

        // Check if this is an initial payment (subscription created < 5 minutes ago)
        // For initial payments, we prefer subscription.renewed (has correct USD discounted amount)
        // over payment.succeeded (has converted BAM amount which is wrong)
        let isInitialPayment = false
        try {
          const subscriptionForCheck = await dodoPayments.subscriptions.retrieve(subscriptionId)
          const createdAt = subscriptionForCheck.created_at ? new Date(subscriptionForCheck.created_at) : null
          const now = new Date()
          
          if (createdAt && (now.getTime() - createdAt.getTime()) < 5 * 60 * 1000) {
            isInitialPayment = true
            console.log(`Subscription created ${Math.round((now.getTime() - createdAt.getTime()) / 1000)}s ago - treating as initial payment`)
          }
        } catch (error) {
          console.error("Error checking subscription age:", error)
        }

        // For initial payments, skip payment.succeeded (has wrong BAM-converted amount)
        // and wait for subscription.renewed (has correct USD discounted amount)
        if (isInitialPayment && event.type === "payment.succeeded") {
          console.log(`Skipping payment.succeeded for initial payment - will wait for subscription.renewed which has correct USD discounted amount`)
          break
        }

        // First, try to get discount code from checkout_sessions (even if profile doesn't exist yet)
        // This is important because webhooks can fire before profile is created
        let discountCode: string | null = null
        let referralCode: string | null = null
        let userId: string | null = null
        let planId: string | null = null
        let billingInterval: string | null = null
        let customerId: string | null = null

        // Look up discount code from checkout_sessions by subscription_id
        // Also try to find by user_id if we can get it from payment metadata
        const paymentUserId = payment.metadata?.user_id || payment.user_id
        let checkoutSession = null

        // First try by subscription_id - get ALL sessions and pick the one with discount_code
        const { data: checkoutSessionsBySub } = await supabase
          .from("checkout_sessions")
          .select("discount_code, referral_code, user_id, dodo_session_id, created_at")
          .eq("dodo_subscription_id", subscriptionId)
          .order("created_at", { ascending: false })

        // Prefer sessions with discount_code
        if (checkoutSessionsBySub && checkoutSessionsBySub.length > 0) {
          const sessionWithDiscount = checkoutSessionsBySub.find(s => s.discount_code)
          checkoutSession = sessionWithDiscount || checkoutSessionsBySub[0]
          console.log(`Found ${checkoutSessionsBySub.length} checkout session(s) for subscription ${subscriptionId}, using: ${checkoutSession?.dodo_session_id || 'none'}`)
        } else if (paymentUserId) {
          // If not found by subscription_id, try by user_id (for initial payments)
          const { data: checkoutByUser } = await supabase
            .from("checkout_sessions")
            .select("discount_code, referral_code, user_id, dodo_session_id")
            .eq("user_id", paymentUserId)
            .is("dodo_subscription_id", null) // Only get sessions that haven't been linked yet
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle()

          if (checkoutByUser) {
            checkoutSession = checkoutByUser
            // Update checkout_sessions with subscription_id for future lookups
            await supabase
              .from("checkout_sessions")
              .update({ dodo_subscription_id: subscriptionId })
              .eq("dodo_session_id", checkoutByUser.dodo_session_id)
            console.log(`Updated checkout_sessions with subscription_id: ${subscriptionId}`)
          }
        }

        if (checkoutSession) {
          discountCode = checkoutSession.discount_code
          referralCode = checkoutSession.referral_code
          userId = checkoutSession.user_id
          console.log(`✓ Retrieved discount_code from checkout_sessions for ${event.type}: ${discountCode || "none"}`)
          if (discountCode) {
            console.log(`  Using checkout session: ${checkoutSession.dodo_session_id} with discount: ${discountCode}`)
          }
        } else {
          console.log(`⚠ No checkout session found for subscription_id: ${subscriptionId} in ${event.type}`)
          if (paymentUserId) {
            console.log(`  Tried to find by user_id: ${paymentUserId}, but no unlinked checkout session found`)
          }
        }

        // Also check payment object itself for discount code
        if (!discountCode) {
          discountCode = payment.metadata?.discount_code ||
                        payment.discount?.code ||
                        payment.promo_code ||
                        payment.coupon_code ||
                        payment.discount_code ||
                        null
          
          if (discountCode) {
            console.log(`✓ Found discount code in payment object: ${discountCode}`)
          }
        }

        // If we still don't have discount code, try to fetch it using discount_id
        // Dodo Payments stores discount_id, and we can fetch the actual code using GET /discounts/{discount_id}
        if (!discountCode) {
          try {
            // Get discount_id from payment or subscription
            const discountId = payment.discount_id
            
            if (discountId) {
              console.log(`Found discount_id: ${discountId}, fetching discount code from Dodo Payments API...`)
              
              try {
                // Try using Dodo Payments SDK discounts.retrieve() method
                const discount = await dodoPayments.discounts.retrieve(discountId)
                discountCode = discount.code || null
                
                if (discountCode) {
                  console.log(`✓ Found discount code from Dodo Payments SDK: ${discountCode}`)
                } else {
                  console.log(`Discount object retrieved but no code field. Keys:`, Object.keys(discount))
                }
              } catch (sdkError: any) {
                // If SDK method doesn't exist or fails, try direct API call
                console.log(`SDK method failed (${sdkError.message}), trying direct API call...`)
                
                const isTestMode = isDodoTestMode()
                const apiBaseUrl = isTestMode 
                  ? "https://test.dodopayments.com" 
                  : "https://live.dodopayments.com"
                
                const discountResponse = await fetch(`${apiBaseUrl}/discounts/${discountId}`, {
                  headers: {
                    'Authorization': `Bearer ${process.env.DODO_PAYMENTS_API_KEY}`,
                    'Content-Type': 'application/json',
                  },
                })
                
                if (discountResponse.ok) {
                  const discountData = await discountResponse.json()
                  discountCode = discountData.code || null
                  console.log(`✓ Found discount code from direct API call: ${discountCode}`)
                } else {
                  const errorText = await discountResponse.text()
                  console.log(`Discount API returned ${discountResponse.status}: ${errorText}`)
                }
              }
            } else {
              console.log(`No discount_id found in payment object`)
            }

            // If we found the discount code, store it for future lookups
            if (discountCode) {
              const sessionIdToCheck = payment.checkout_session_id || payment.session_id
              if (sessionIdToCheck && paymentUserId) {
                await supabase
                  .from("checkout_sessions")
                  .upsert({
                    dodo_session_id: sessionIdToCheck,
                    user_id: paymentUserId,
                    discount_code: discountCode,
                    dodo_subscription_id: subscriptionId,
                  }, {
                    onConflict: 'dodo_session_id'
                  })
                console.log(`Stored discount code in checkout_sessions for future lookups`)
              }
            } else {
              console.log(`No discount code found - discount_id: ${discountId || "none"}`)
            }
          } catch (error) {
            console.error("Error fetching discount code from Dodo Payments API:", error)
          }
        }

        // Get user profile to find user_id and plan info
        // Scheduled downgrades are applied by cron at effective_at, not on renewal.
        const { data: profile } = await supabase
          .from("user_profiles")
          .select("user_id, subscription_type, current_plan_id, billing_interval, dodo_customer_id, dodo_subscription_id, pending_downgrade_to, pending_downgrade_interval, pending_billing_interval")
          .eq("dodo_subscription_id", subscriptionId)
          .single()
        
        // If this is a renewal and there's a pending downgrade, apply it now
        if (profile && !isInitialPayment && (profile.pending_downgrade_to || profile.pending_billing_interval)) {
          console.log(`[RENEWAL] Processing pending downgrade for subscription ${subscriptionId}`)
          console.log(`  - pending_downgrade_to: ${profile.pending_downgrade_to || "none"}`)
          console.log(`  - pending_billing_interval: ${profile.pending_billing_interval || "none"}`)
          
          // Apply pending downgrade
          const downgradeUpdate: any = {}
          if (profile.pending_downgrade_to) {
            downgradeUpdate.subscription_type = profile.pending_downgrade_to
            downgradeUpdate.current_plan_id = profile.pending_downgrade_to
            downgradeUpdate.pending_downgrade_to = null
            downgradeUpdate.pending_downgrade_interval = null
            console.log(`  - Applying downgrade to: ${profile.pending_downgrade_to}`)
          }
          if (profile.pending_downgrade_interval) {
            downgradeUpdate.billing_interval = profile.pending_downgrade_interval
            downgradeUpdate.pending_downgrade_interval = null
            console.log(`  - Applying billing interval change to: ${profile.pending_downgrade_interval}`)
          } else if (profile.pending_billing_interval) {
            downgradeUpdate.billing_interval = profile.pending_billing_interval
            downgradeUpdate.pending_billing_interval = null
            console.log(`  - Applying billing interval change to: ${profile.pending_billing_interval}`)
          }
          
          if (Object.keys(downgradeUpdate).length > 0) {
            await supabase
              .from("user_profiles")
              .update(downgradeUpdate)
              .eq("dodo_subscription_id", subscriptionId)
            console.log(`✓ Applied pending downgrade for subscription ${subscriptionId}`)
            
            // Update local profile object for use below
            if (downgradeUpdate.subscription_type) {
              profile.subscription_type = downgradeUpdate.subscription_type
            }
            if (downgradeUpdate.billing_interval) {
              profile.billing_interval = downgradeUpdate.billing_interval
            }
          }
        }

        if (profile) {
          // Use profile data if available
          userId = profile.user_id
          planId = profile.subscription_type
          billingInterval = profile.billing_interval
          customerId = profile.dodo_customer_id
        } else if (!userId) {
          // If no profile and no checkout session, we can't process this payment
          console.log(`No profile or checkout session found for subscription ${subscriptionId} in ${event.type}`)
          break
        }

        // Paid subscription: they got charged = reset usage and set period start (billing date). Monthly and yearly both get monthly allowance.
        if (userId) {
          const paymentDate = payment.created_at || payment.paid_at || new Date().toISOString()
          const periodStart = typeof paymentDate === "string" ? paymentDate : new Date(paymentDate).toISOString()
          const { error: usageResetError } = await supabase
            .from("user_profiles")
            .update({
              website_scans_used: 0,
              website_leads_used: 0,
              client_scans_used: 0,
              client_leads_used: 0,
              ai_insights_used: 0,
              usage_reset_date: periodStart,
            })
            .eq("user_id", userId)
          if (usageResetError) {
            console.error("[WEBHOOK] Failed to reset usage on payment:", usageResetError)
          } else {
            console.log(`[WEBHOOK] ✓ Reset usage and set usage_reset_date to ${periodStart} for user ${userId} (${event.type})`)
          }
        }

        // If we still don't have plan info, try to get it from subscription metadata or payment
        // Also fetch subscription to get discount_id
        let subscription: any = null
        if (!planId || !billingInterval || !customerId || !discountCode) {
          try {
            subscription = await dodoPayments.subscriptions.retrieve(subscriptionId)
            if (subscription.metadata) {
              planId = planId || subscription.metadata.plan_id || null
              billingInterval = billingInterval || subscription.metadata.billing_interval || null
            }
            customerId = customerId || subscription.customer?.customer_id || (subscription as { customer_id?: string }).customer_id || null
            
            // Get discount code from subscription.discount_id when we don't have it yet (e.g. renewal / upgrade from trial)
            if (!discountCode && subscription.discount_id) {
              try {
                const discount = await dodoPayments.discounts.retrieve(subscription.discount_id)
                discountCode = discount.code || null
                if (discountCode) {
                  console.log(`[AFFILIATE DEBUG] Got discount_code from subscription discount_id: ${discountCode}`)
                }
              } catch (discountErr) {
                console.error("Error fetching discount from subscription:", discountErr)
              }
            }
          } catch (error) {
            console.error("Error fetching subscription details:", error)
          }
        }

        // Lifetime commission: if we still don't have discount_code (e.g. discount cycles expired on Dodo), use the code from a previous payment for this subscription
        if (!discountCode && subscriptionId) {
          const { data: prevPayment } = await supabase
            .from("payments")
            .select("discount_code")
            .eq("dodo_subscription_id", subscriptionId)
            .not("discount_code", "is", null)
            .order("payment_date", { ascending: false })
            .limit(1)
            .maybeSingle()
          if (prevPayment?.discount_code) {
            discountCode = prevPayment.discount_code
            console.log(`[AFFILIATE] Lifetime attribution: using discount_code from previous payment for this subscription: ${discountCode}`)
          }
        }

        // isInitialPayment is already checked above, no need to check again

        // Log payment object for debugging
        console.log(`=== ${event.type} payment data ===`)
        console.log("Payment object keys:", Object.keys(payment))
        console.log("Payment metadata:", JSON.stringify(payment.metadata, null, 2))
        console.log("Payment discount:", JSON.stringify(payment.discount, null, 2))
        console.log("Payment amount fields:", {
          amount_total: payment.amount_total,
          amount_subtotal: payment.amount_subtotal,
          amount: payment.amount,
          total: payment.total,
          settlement_amount: (payment as { settlement_amount?: number }).settlement_amount,
          settlement_currency: (payment as { settlement_currency?: string }).settlement_currency,
        })

        // Prefer settlement amount (USD) for Adaptive Currency so we never store MYR/etc as USD
        let amountPaid: number | null = null
        const paySettlement = (payment as { settlement_amount?: number; settlement_currency?: string })
        if (paySettlement.settlement_amount != null && paySettlement.settlement_currency === "USD") {
          amountPaid = parseFloat(paySettlement.settlement_amount.toString()) / 100
          console.log(`[AFFILIATE DEBUG] Using settlement amount (USD): $${amountPaid}`)
        }

        if (amountPaid == null && event.type === "payment.succeeded") {
          // For initial payment, prefer amount_subtotal (net after discount, before taxes)
          if (payment.amount_subtotal) {
            amountPaid = parseFloat(payment.amount_subtotal) / 100
            console.log(`[AFFILIATE DEBUG] Using amount_subtotal (net after discount, before taxes): $${amountPaid}`)
          } else if (payment.total_amount) {
            amountPaid = parseFloat(payment.total_amount) / 100
            console.log(`[AFFILIATE DEBUG] Using total_amount (may include taxes): $${amountPaid}`)
            console.warn(`[AFFILIATE DEBUG] ⚠ WARNING: total_amount may include taxes`)
          }
          // If we have discount code but amount looks like full price, use discounted amount for revenue/commission
          if (amountPaid && discountCode && planId && billingInterval) {
            const { PLANS } = await import("@/lib/subscription/plans")
            const planPrice = billingInterval === "monthly" ? PLANS[planId as keyof typeof PLANS]?.monthlyPrice : PLANS[planId as keyof typeof PLANS]?.yearlyPrice
            if (planPrice && Math.abs(amountPaid - planPrice) < 0.01) {
              let discountPercent: number | null = null
              try {
                const sub = await dodoPayments.subscriptions.retrieve(subscriptionId)
                if (sub.discount_id) {
                  const discountDetails = await dodoPayments.discounts.retrieve(sub.discount_id)
                  const d = discountDetails as { percentage?: number; percent_off?: number; percent_off_amount?: number }
                  discountPercent = d.percentage ?? d.percent_off ?? d.percent_off_amount ?? null
                }
              } catch (_) {}
              if (!discountPercent) discountPercent = 20
              const expectedDiscounted = planPrice * (1 - discountPercent / 100)
              amountPaid = expectedDiscounted
              console.log(`[AFFILIATE DEBUG] payment.succeeded: full price detected with discount code - using discounted $${amountPaid.toFixed(2)}`)
            }
          }
        }
        if (amountPaid == null && (event.type === "subscription.renewed" || event.type === "invoice.paid")) {
          // For recurring payments, use recurring_pre_tax_amount (net after discount, before taxes)
          // This is the correct amount for commission calculation
          const rawAmount = payment.recurring_pre_tax_amount
            ? parseFloat(payment.recurring_pre_tax_amount) / 100
            : null
          
          if (rawAmount) {
            amountPaid = rawAmount
            console.log(`[AFFILIATE DEBUG] Using recurring_pre_tax_amount (net after discount, before taxes): $${amountPaid}`)
          }
          
          // If we have a discount code but the amount looks like full price, calculate discounted amount
          if (rawAmount && discountCode) {
            // Get plan price to compare
            const { PLANS } = await import("@/lib/subscription/plans")
            const planPrice = planId && billingInterval 
              ? (billingInterval === "monthly" ? PLANS[planId as keyof typeof PLANS]?.monthlyPrice : PLANS[planId as keyof typeof PLANS]?.yearlyPrice)
              : null
            
            console.log(`Checking discount: rawAmount=$${rawAmount}, planPrice=$${planPrice}, discountCode=${discountCode}`)
            
            // Try to get discount details to calculate the correct amount
            let discountPercent: number | null = null
            try {
              // First try to get discount_id from payment, then subscription
              let discountIdToUse = paymentDiscountId
              if (!discountIdToUse) {
                try {
                  const subscription = await dodoPayments.subscriptions.retrieve(subscriptionId)
                  discountIdToUse = subscription.discount_id
                  console.log(`Got discount_id ${discountIdToUse} from subscription`)
                } catch (subError) {
                  console.error("Error fetching subscription:", subError)
                }
              }
              
              if (discountIdToUse) {
                try {
                  const discountDetails = await dodoPayments.discounts.retrieve(discountIdToUse)
                  const d2 = discountDetails as { percentage?: number; percent_off?: number; percent_off_amount?: number }
                  discountPercent = d2.percentage || d2.percent_off || d2.percent_off_amount || null
                  console.log(`Fetched discount percent: ${discountPercent}%`)
                } catch (discountError) {
                  console.error("Error fetching discount details:", discountError)
                }
              }
            } catch (error) {
              console.error("Error in discount lookup:", error)
            }
            
            // If we have discount code and plan price, calculate discounted amount
            if (planPrice && discountCode) {
              // If we couldn't get discount percent from API, try common values
              if (!discountPercent) {
                console.log(`⚠ Could not fetch discount percent - trying common values`)
                // Try common discount percentages (20% is most common for NEMA1)
                const commonDiscounts = [20, 25, 30, 15, 10]
                for (const testPercent of commonDiscounts) {
                  const testDiscounted = planPrice * (1 - testPercent / 100)
                  // If raw amount is full price, use the first common discount
                  if (Math.abs(rawAmount - planPrice) < 0.01) {
                    discountPercent = testPercent
                    console.log(`Using common discount: ${testPercent}%`)
                    break
                  }
                }
              }
              
              if (discountPercent && discountPercent > 0) {
                const expectedDiscounted = planPrice * (1 - discountPercent / 100)
                console.log(`Plan price: $${planPrice}, Discount: ${discountPercent}%, Expected discounted: $${expectedDiscounted.toFixed(2)}`)
                
                // If the amount matches full price but we have discount, Dodo didn't apply it
                // ALWAYS use calculated discounted amount when we have discount code and full price
                if (Math.abs(rawAmount - planPrice) < 0.01) {
                  amountPaid = expectedDiscounted
                  console.log(`⚠ Dodo charged full price - using calculated discounted amount $${amountPaid.toFixed(2)} instead of $${rawAmount}`)
                } else if (Math.abs(rawAmount - expectedDiscounted) < 0.01) {
                  // Amount matches expected discounted price - discount was applied
                  amountPaid = rawAmount
                  console.log(`✓ Discount was applied correctly - amount: $${amountPaid}`)
                } else {
                  // Amount is different - if we have discount code, prefer calculated amount for commission
                  amountPaid = expectedDiscounted
                  console.log(`⚠ Amount $${rawAmount} doesn't match expected - using calculated discounted $${expectedDiscounted.toFixed(2)} for commission tracking`)
                }
              } else {
                console.log(`⚠ Could not determine discount percent - using raw amount`)
                amountPaid = rawAmount
              }
            } else {
              console.log(`⚠ Missing planPrice (${planPrice}) or discountCode (${discountCode}) - using raw amount`)
              amountPaid = rawAmount
            }
          } else {
            amountPaid = rawAmount
          }
          
          if (!amountPaid) {
            console.log(`Could not determine payment amount from recurring_pre_tax_amount`)
          } else {
            console.log(`Payment amount from recurring_pre_tax_amount: ${amountPaid}${discountCode ? ` (with discount code: ${discountCode})` : ''}`)
          }
        }

        // Original amount (full price before discount) for display in affiliate "Price Paid (Discounted)" column
        let finalAmountOriginal: number | null = amountPaid
        if (discountCode && planId && billingInterval && amountPaid != null) {
          const { PLANS } = await import("@/lib/subscription/plans")
          const planPrice = billingInterval === "monthly"
            ? PLANS[planId as keyof typeof PLANS]?.monthlyPrice
            : PLANS[planId as keyof typeof PLANS]?.yearlyPrice
          if (planPrice != null && amountPaid < planPrice + 0.01) {
            finalAmountOriginal = planPrice
          }
        }

        // Note: isInitialPayment check is already done at the beginning of this case block (line 689)
        // If it was an initial payment and payment.succeeded, we already broke there

        // Check if payment already exists for this subscription and payment_id to avoid duplicates
        let shouldSavePayment = true
        if (payment.payment_id || payment.id) {
          const paymentId = payment.payment_id || payment.id
          const { data: existingPayment } = await supabase
            .from("payments")
            .select("id")
            .eq("dodo_payment_id", paymentId)
            .maybeSingle()

          if (existingPayment) {
            console.log(`Payment with dodo_payment_id ${paymentId} already exists, skipping duplicate`)
            shouldSavePayment = false
          }
        }

        // If upgrade-from-trial placeholder exists, update it with real Dodo payment data (avoid duplicate, fix amount)
        if (shouldSavePayment && amountPaid !== null && amountPaid > 0 && userId && planId && billingInterval) {
          const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()
          const { data: placeholderRow } = await supabase
            .from("payments")
            .select("id")
            .eq("dodo_subscription_id", subscriptionId)
            .like("dodo_payment_id", "upgrade-from-trial-%")
            .gte("payment_date", fiveMinAgo)
            .maybeSingle()

          if (placeholderRow) {
            const realPaymentId = payment.payment_id || payment.id || null
            // Use plan full price as amount_original when we have a discount (so affiliate UI shows full price struck through)
            let updateAmountOriginal = finalAmountOriginal || amountPaid
            if (discountCode && planId && billingInterval) {
              const { PLANS } = await import("@/lib/subscription/plans")
              const plan = PLANS[planId as keyof typeof PLANS]
              if (plan) {
                updateAmountOriginal = billingInterval === "monthly" ? plan.monthlyPrice : plan.yearlyPrice / 12
              }
            }
            const { error: updateErr } = await supabase
              .from("payments")
              .update({
                dodo_payment_id: realPaymentId,
                amount_paid: amountPaid,
                amount_original: updateAmountOriginal,
                discount_code: discountCode,
                referral_code: referralCode,
                payment_date: payment.created_at || payment.paid_at || new Date().toISOString(),
              })
              .eq("id", placeholderRow.id)

            if (updateErr) {
              console.error("[WEBHOOK PAYMENT SAVE] Error updating upgrade-from-trial placeholder:", updateErr)
            } else {
              console.log(`[WEBHOOK PAYMENT SAVE] ✓ Updated upgrade-from-trial placeholder with real payment: $${amountPaid}${discountCode ? ` (affiliate: ${discountCode})` : ""}`)
            }
            shouldSavePayment = false
          }
        }

        // Also check if we already have a payment for this subscription on the same date (within 1 minute)
        if (shouldSavePayment) {
          const paymentDate = payment.created_at || payment.paid_at || new Date().toISOString()
          const paymentDateObj = new Date(paymentDate)
          const oneMinuteAgo = new Date(paymentDateObj.getTime() - 60 * 1000)
          const oneMinuteLater = new Date(paymentDateObj.getTime() + 60 * 1000)

          const { data: recentPayment } = await supabase
            .from("payments")
            .select("id, amount_paid")
            .eq("dodo_subscription_id", subscriptionId)
            .gte("payment_date", oneMinuteAgo.toISOString())
            .lte("payment_date", oneMinuteLater.toISOString())
            .maybeSingle()

          if (recentPayment) {
            console.log(`Payment for subscription ${subscriptionId} already exists within 1 minute (amount: $${recentPayment.amount_paid}), skipping duplicate`)
            shouldSavePayment = false
          }
        }

        // Save recurring payment (or initial payment if profile doesn't exist yet)
        if (shouldSavePayment && amountPaid !== null && amountPaid > 0 && userId && planId && billingInterval) {
          const { PLANS, getDisplayAmount } = await import("@/lib/subscription/plans")
          // Cap amount at plan price so wrong-currency or wrong-unit from Dodo doesn't persist
          const amountToStore = getDisplayAmount(amountPaid, planId, billingInterval)

          // payment_type: for recent sales display (upgrade_difference → show "+$X") and reporting
          let paymentType: 'initial' | 'renewal' | 'upgrade_full' | 'upgrade_difference' | null = null
          const metaType = payment.metadata?.payment_type || payment.metadata?.upgrade_type
          if (metaType === 'upgrade_difference' || metaType === 'difference') {
            paymentType = 'upgrade_difference'
          } else if (metaType === 'initial' || metaType === 'upgrade_full' || metaType === 'renewal') {
            paymentType = metaType
          } else if (isInitialPayment) {
            paymentType = 'initial'
          } else {
            const planPrice = billingInterval === "monthly"
              ? PLANS[planId as keyof typeof PLANS]?.monthlyPrice
              : (PLANS[planId as keyof typeof PLANS]?.yearlyPrice ?? 0) / 12
            if (planPrice != null && amountPaid < planPrice * 0.6) {
              paymentType = 'upgrade_difference'
            }
          }

          const paymentData: Record<string, unknown> = {
            user_id: userId,
            dodo_customer_id: customerId,
            dodo_subscription_id: subscriptionId,
            dodo_checkout_session_id: payment.checkout_session_id || payment.session_id || payment.checkout_session_id || null,
            dodo_payment_id: payment.payment_id || payment.id || payment.payment_id || null,
            amount_paid: amountToStore,
            amount_original: finalAmountOriginal ?? amountToStore,
            currency: paySettlement.settlement_currency === "USD" ? "USD" : (payment.currency || "USD"),
            plan_id: planId,
            billing_interval: billingInterval,
            discount_code: discountCode,
            referral_code: referralCode,
            payment_status: 'completed',
            payment_date: payment.created_at || payment.paid_at || new Date().toISOString(),
          }
          if (paymentType) (paymentData as any).payment_type = paymentType

          console.log(`[WEBHOOK PAYMENT SAVE] Saving payment (${event.type}):`)
          console.log(`  - subscription_id: ${subscriptionId}`)
          console.log(`  - user_id: ${userId}`)
          console.log(`  - amount_paid (stored): ${amountToStore}${amountToStore !== amountPaid ? ` (capped from ${amountPaid})` : ""}`)
          console.log(`  - amount_original: ${finalAmountOriginal ?? amountToStore}`)
          console.log(`  - discount_code: ${discountCode ?? "none"}`)
          console.log(`  - plan_id: ${planId}, billing_interval: ${billingInterval}`)

          const { error: paymentError } = await supabase
            .from("payments")
            .insert(paymentData)

          if (paymentError) {
            console.error("[WEBHOOK PAYMENT SAVE] Error saving payment:", paymentError)
          } else {
            console.log(`[WEBHOOK PAYMENT SAVE] ✓ Payment saved: $${amountToStore} for subscription ${subscriptionId}${discountCode ? ` (affiliate code: ${discountCode})` : ""} user ${userId}`)
            if (discountCode) {
              const { data: affiliate } = await supabase
                .from("affiliates")
                .select("id, name, discount_code")
                .eq("discount_code", discountCode)
                .eq("is_active", true)
                .single()
              if (affiliate) {
                console.log(`[AFFILIATE] ✓ Recurring payment attributed to affiliate: ${affiliate.name} (${affiliate.discount_code})`)
              }
            }
          }
        } else {
          console.log(`[WEBHOOK PAYMENT SAVE] Skipping - missing data: userId=${!!userId}, planId=${!!planId}, billingInterval=${!!billingInterval}, amountPaid=${amountPaid}, subscriptionId=${subscriptionId}`)
        }

        break
      }

      default:
        console.log(`Unhandled webhook event type: ${event.type}`)
    }

    return NextResponse.json({ received: true })
  } catch (error: any) {
    console.error("Error processing webhook:", error)
    return NextResponse.json(
      { error: error.message || "Failed to process webhook" },
      { status: 500 }
    )
  }
}
