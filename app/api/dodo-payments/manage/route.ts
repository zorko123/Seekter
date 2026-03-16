import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { dodoPayments, isDodoTestMode } from "@/lib/dodo-payments/client"

// Get customer portal link
export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get user's customer ID
    const adminSupabase = createAdminClient()
    const { data: profile } = await adminSupabase
      .from("user_profiles")
      .select("dodo_customer_id, dodo_subscription_id")
      .eq("user_id", user.id)
      .single()

    if (!profile?.dodo_customer_id) {
      return NextResponse.json({ error: "No active subscription found" }, { status: 404 })
    }

    // Create customer portal session using Dodo Payments API
    try {
      const isTestMode = isDodoTestMode()
      const baseUrl = isTestMode 
        ? "https://test.dodopayments.com" 
        : "https://live.dodopayments.com"

      // Get return URL for customer portal (redirects back after payment method update)
      const appBaseUrl = process.env.NEXT_PUBLIC_APP_URL || 
                        (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ||
                        "http://localhost:3000"
      const returnUrl = `${appBaseUrl}/api/dodo-payments/success`

      const response = await fetch(
        `${baseUrl}/customers/${profile.dodo_customer_id}/customer-portal/session`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${process.env.DODO_PAYMENTS_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            return_url: returnUrl,
          }),
        }
      )

      if (!response.ok) {
        const errorText = await response.text()
        console.error("Failed to create portal session:", response.status, errorText)
        throw new Error(`Failed to create customer portal session: ${response.status}`)
      }

      const data = await response.json()
      console.log("Customer portal session created:", data)
      
      return NextResponse.json({
        portalUrl: data.link,
        customerId: profile.dodo_customer_id,
      })
    } catch (error: any) {
      console.error("Error creating customer portal session:", error)
      // Fallback: return subscription details if portal creation fails
      if (profile.dodo_subscription_id) {
        try {
          const subscription = await dodoPayments.subscriptions.retrieve(profile.dodo_subscription_id)
          return NextResponse.json({
            subscription: {
              id: subscription.subscription_id || (subscription as { id?: string }).id,
              status: subscription.status,
              product_id: subscription.product_id,
              customer_id: subscription.customer?.customer_id || (subscription as { customer_id?: string }).customer_id,
              next_billing_date: subscription.next_billing_date,
              previous_billing_date: subscription.previous_billing_date,
              cancel_at_next_billing_date: subscription.cancel_at_next_billing_date,
              cancelled_at: subscription.cancelled_at,
              created_at: subscription.created_at,
              metadata: subscription.metadata,
            },
          })
        } catch (subError) {
          return NextResponse.json(
            { error: "Failed to create customer portal session" },
            { status: 500 }
          )
        }
      }
      return NextResponse.json(
        { error: "Failed to create customer portal session" },
        { status: 500 }
      )
    }
  } catch (error: any) {
    console.error("Error in manage route:", error)
    return NextResponse.json(
      { error: error.message || "Failed to process request" },
      { status: 500 }
    )
  }
}

// Cancel subscription
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { action, cancelImmediately } = body

    if (action !== "cancel") {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    // Get user's subscription ID
    const adminSupabase = createAdminClient()
    const { data: profile } = await adminSupabase
      .from("user_profiles")
      .select("dodo_subscription_id")
      .eq("user_id", user.id)
      .single()

    if (!profile?.dodo_subscription_id) {
      return NextResponse.json({ error: "No active subscription found" }, { status: 404 })
    }

    // Cancel subscription
    if (cancelImmediately) {
      await dodoPayments.subscriptions.update(profile.dodo_subscription_id, {
        status: "cancelled",
      })
    } else {
      await dodoPayments.subscriptions.update(profile.dodo_subscription_id, {
        cancel_at_next_billing_date: true,
      })
    }

    // Update database.
    // IMPORTANT: DB check constraint does NOT allow a native \"scheduled_for_cancellation\" status.
    // We keep subscription_status = \"active\" and use cancellation_scheduled_at to represent
    // \"scheduled for cancellation\" at the application layer.
    let dbUpdate: { subscription_status: string; cancellation_scheduled_at?: string | null } = {
      subscription_status: cancelImmediately ? "cancelled" : "active",
      ...(cancelImmediately && { cancellation_scheduled_at: null }),
    }
    if (!cancelImmediately) {
      try {
        const sub = await dodoPayments.subscriptions.retrieve(profile.dodo_subscription_id)
        const at = (sub as { next_billing_date?: string }).next_billing_date ?? (sub as { cancellation_date?: string }).cancellation_date
        if (at) dbUpdate.cancellation_scheduled_at = at
      } catch (_) {}
    }

    await adminSupabase
      .from("user_profiles")
      .update(dbUpdate)
      .eq("user_id", user.id)

    return NextResponse.json({
      success: true,
      message: cancelImmediately
        ? "Subscription cancelled immediately"
        : "Subscription will be cancelled at the end of the billing period",
    })
  } catch (error: any) {
    console.error("Error cancelling subscription:", error)
    return NextResponse.json(
      { error: error.message || "Failed to cancel subscription" },
      { status: 500 }
    )
  }
}
