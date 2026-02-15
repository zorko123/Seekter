import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import crypto from "crypto"

/**
 * Verify webhook signature from Dodo Payments
 * According to Dodo Payments docs:
 * - Signature is HMAC SHA-256 of: webhook-id.webhook-timestamp.payload
 * - Header name is "webhook-signature"
 */
function verifyWebhookSignature(
  payload: string,
  webhookId: string,
  webhookTimestamp: string,
  signature: string,
  secret: string
): boolean {
  try {
    // Concatenate webhook-id, timestamp, and payload separated by "."
    const signedPayload = `${webhookId}.${webhookTimestamp}.${payload}`
    
    // Compute HMAC SHA-256
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(signedPayload)
      .digest("hex")

    // Use constant-time comparison
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    )
  } catch {
    return false
  }
}

export async function POST(request: NextRequest) {
  try {
    // Get webhook secret from environment
    const webhookSecret = process.env.DODO_PAYMENTS_WEBHOOK_KEY || ""

    if (!webhookSecret) {
      console.error("DODO_PAYMENTS_WEBHOOK_KEY is not set")
      return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 })
    }

    // Get raw body for signature verification
    const rawBody = await request.text()
    
    // Get webhook headers (Dodo Payments uses webhook-signature, webhook-id, webhook-timestamp)
    const signature = request.headers.get("webhook-signature") || ""
    const webhookId = request.headers.get("webhook-id") || ""
    const webhookTimestamp = request.headers.get("webhook-timestamp") || ""

    if (!signature || !webhookId || !webhookTimestamp) {
      console.error("Missing webhook headers")
      return NextResponse.json({ error: "Missing webhook headers" }, { status: 400 })
    }

    // Verify webhook signature
    if (!verifyWebhookSignature(rawBody, webhookId, webhookTimestamp, signature, webhookSecret)) {
      console.error("Invalid webhook signature")
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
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
        const userId = session.metadata?.user_id
        const planId = session.metadata?.plan_id
        const billingInterval = session.metadata?.billing_interval

        if (!userId || !planId || !billingInterval) {
          console.error("Missing metadata in checkout session", session)
          return NextResponse.json({ error: "Missing metadata" }, { status: 400 })
        }

        // Get customer and subscription IDs from session
        const customerId = session.customer_id
        const subscriptionId = session.subscription_id

        // Update user profile with subscription information. Reset usage to 0 so upgrade shows fresh slate.
        const { error: updateError } = await supabase
          .from("user_profiles")
          .update({
            subscription_type: planId,
            subscription_status: "active",
            billing_interval: billingInterval,
            dodo_customer_id: customerId,
            dodo_subscription_id: subscriptionId,
            usage_reset_date: new Date().toISOString(),
            website_scans_used: 0,
            website_leads_used: 0,
            client_scans_used: 0,
            client_leads_used: 0,
            ai_insights_used: 0,
          })
          .eq("user_id", userId)

        if (updateError) {
          console.error("Error updating user profile:", updateError)
          return NextResponse.json({ error: "Failed to update user profile" }, { status: 500 })
        }

        console.log(`Subscription activated for user ${userId}: ${planId} (${billingInterval})`)
        break
      }

      case "subscription.updated": {
        const subscription = event.data
        const subscriptionId = subscription.id
        const status = subscription.status

        if (!subscriptionId) {
          console.error("Missing subscription ID in event", subscription)
          return NextResponse.json({ error: "Missing subscription ID" }, { status: 400 })
        }

        // Find user by subscription ID and update status
        const { error: updateError } = await supabase
          .from("user_profiles")
          .update({
            subscription_status: status === "active" ? "active" : status === "cancelled" ? "cancelled" : "expired",
          })
          .eq("dodo_subscription_id", subscriptionId)

        if (updateError) {
          console.error("Error updating subscription status:", updateError)
          return NextResponse.json({ error: "Failed to update subscription" }, { status: 500 })
        }

        console.log(`Subscription ${subscriptionId} updated to status: ${status}`)
        break
      }

      case "subscription.cancelled": {
        const subscription = event.data
        const subscriptionId = subscription.id

        if (!subscriptionId) {
          console.error("Missing subscription ID in event", subscription)
          return NextResponse.json({ error: "Missing subscription ID" }, { status: 400 })
        }

        // Update subscription status to cancelled
        const { error: updateError } = await supabase
          .from("user_profiles")
          .update({
            subscription_status: "cancelled",
          })
          .eq("dodo_subscription_id", subscriptionId)

        if (updateError) {
          console.error("Error cancelling subscription:", updateError)
          return NextResponse.json({ error: "Failed to cancel subscription" }, { status: 500 })
        }

        console.log(`Subscription ${subscriptionId} cancelled`)
        break
      }

      case "subscription.expired": {
        const subscription = event.data
        const subscriptionId = subscription.id

        if (!subscriptionId) {
          console.error("Missing subscription ID in event", subscription)
          return NextResponse.json({ error: "Missing subscription ID" }, { status: 400 })
        }

        // Update subscription status to expired
        const { error: updateError } = await supabase
          .from("user_profiles")
          .update({
            subscription_status: "expired",
          })
          .eq("dodo_subscription_id", subscriptionId)

        if (updateError) {
          console.error("Error expiring subscription:", updateError)
          return NextResponse.json({ error: "Failed to expire subscription" }, { status: 500 })
        }

        console.log(`Subscription ${subscriptionId} expired`)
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
