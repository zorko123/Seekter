import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

// PATCH - Suspend user (set subscription_status to 'on_hold')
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

    if (!id) {
      return NextResponse.json(
        { error: "Missing user ID" },
        { status: 400 }
      )
    }

    const adminClient = createAdminClient()

    // Update subscription_status to 'on_hold'
    const { error: updateError } = await adminClient
      .from("user_profiles")
      .update({
        subscription_status: "on_hold",
      })
      .eq("user_id", id)

    if (updateError) {
      console.error("Error suspending user:", updateError)
      return NextResponse.json(
        { error: updateError.message || "Failed to suspend user" },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true, message: "User suspended successfully" })
  } catch (error: any) {
    console.error("Error suspending user:", error)
    return NextResponse.json(
      { error: error.message || "Failed to suspend user" },
      { status: 500 }
    )
  }
}
