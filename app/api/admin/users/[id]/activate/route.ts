import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

// PATCH - Activate user subscription (manually set plan without payment)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()

    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 403 }
      )
    }

    const { id } = await params
    const body = await request.json()
    const { planId, billingInterval } = body

    if (!id) {
      return NextResponse.json(
        { error: "Missing user ID" },
        { status: 400 }
      )
    }

    if (!planId || !billingInterval) {
      return NextResponse.json(
        { error: "Missing planId or billingInterval" },
        { status: 400 }
      )
    }

    if (!["early_adopter", "starter", "growth", "business"].includes(planId)) {
      return NextResponse.json(
        { error: "Invalid planId. Must be early_adopter, starter, growth, or business" },
        { status: 400 }
      )
    }

    if (!["monthly", "yearly"].includes(billingInterval)) {
      return NextResponse.json(
        { error: "Invalid billingInterval. Must be monthly or yearly" },
        { status: 400 }
      )
    }

    const adminClient = createAdminClient()

    // Calculate trial_end_date for starter plan (3 days from now)
    let trialEndDate = null
    if (planId === "starter") {
      const trialEnd = new Date()
      trialEnd.setDate(trialEnd.getDate() + 3)
      trialEndDate = trialEnd.toISOString()
    }

    // Update user profile with subscription information
    // Note: We don't set dodo_customer_id or dodo_subscription_id since this is manual activation
    const { error: updateError } = await adminClient
      .from("user_profiles")
      .update({
        subscription_type: planId,
        current_plan_id: planId,
        subscription_status: "active",
        billing_interval: billingInterval,
        trial_end_date: trialEndDate,
        usage_reset_date: new Date().toISOString(),
        has_ever_had_paid_subscription: true,
      })
      .eq("user_id", id)

    if (updateError) {
      console.error("Error activating user subscription:", updateError)
      return NextResponse.json(
        { error: updateError.message || "Failed to activate subscription" },
        { status: 500 }
      )
    }

    return NextResponse.json({ 
      success: true, 
      message: `Subscription activated: ${planId} (${billingInterval})` 
    })
  } catch (error: any) {
    console.error("Error activating user subscription:", error)
    return NextResponse.json(
      { error: error.message || "Failed to activate subscription" },
      { status: 500 }
    )
  }
}
