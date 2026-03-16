import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

// PATCH - Bulk actions (suspend, activate, delete)
export async function PATCH(request: NextRequest) {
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

    const body = await request.json()
    const { userIds, action, planId, billingInterval } = body

    if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
      return NextResponse.json(
        { error: "Missing or invalid userIds array" },
        { status: 400 }
      )
    }

    if (!action || !["suspend", "activate", "delete"].includes(action)) {
      return NextResponse.json(
        { error: "Missing or invalid action. Must be suspend, activate, or delete" },
        { status: 400 }
      )
    }

    // Prevent deleting yourself
    if (action === "delete" && userIds.includes(userId)) {
      return NextResponse.json(
        { error: "You cannot delete your own account" },
        { status: 400 }
      )
    }

    const adminClient = createAdminClient()
    const results = { success: 0, failed: 0, errors: [] as string[] }

    if (action === "suspend") {
      // Suspend users (set subscription_status to 'on_hold')
      const { error: updateError } = await adminClient
        .from("user_profiles")
        .update({ subscription_status: "on_hold" })
        .in("user_id", userIds)

      if (updateError) {
        return NextResponse.json(
          { error: updateError.message || "Failed to suspend users" },
          { status: 500 }
        )
      }

      results.success = userIds.length
    } else if (action === "activate") {
      if (!planId || !billingInterval) {
        return NextResponse.json(
          { error: "Missing planId or billingInterval for activate action" },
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

      // Calculate trial_end_date for starter plan (3 days from now)
      let trialEndDate = null
      if (planId === "starter") {
        const trialEnd = new Date()
        trialEnd.setDate(trialEnd.getDate() + 3)
        trialEndDate = trialEnd.toISOString()
      }

      // Activate subscriptions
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
        .in("user_id", userIds)

      if (updateError) {
        return NextResponse.json(
          { error: updateError.message || "Failed to activate subscriptions" },
          { status: 500 }
        )
      }

      results.success = userIds.length
    } else if (action === "delete") {
      // Delete users
      for (const id of userIds) {
        try {
          // Delete user profile
          await adminClient
            .from("user_profiles")
            .delete()
            .eq("user_id", id)

          // Delete auth user
          const { error: authError } = await adminClient.auth.admin.deleteUser(id)
          if (authError) {
            results.failed++
            results.errors.push(`Failed to delete user ${id}: ${authError.message}`)
          } else {
            results.success++
          }
        } catch (error: any) {
          results.failed++
          results.errors.push(`Failed to delete user ${id}: ${error.message}`)
        }
      }
    }

    return NextResponse.json({
      success: true,
      results,
      message: `${action} completed: ${results.success} succeeded, ${results.failed} failed`
    })
  } catch (error: any) {
    console.error("Error in bulk action:", error)
    return NextResponse.json(
      { error: error.message || "Failed to perform bulk action" },
      { status: 500 }
    )
  }
}
