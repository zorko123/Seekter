import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

export async function DELETE(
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

    // Prevent deleting yourself
    if (id === userId) {
      return NextResponse.json(
        { error: "You cannot delete your own account" },
        { status: 400 }
      )
    }

    const adminClient = createAdminClient()

    // Delete user profile first
    const { error: profileError } = await adminClient
      .from("user_profiles")
      .delete()
      .eq("user_id", id)

    if (profileError) {
      console.error("Error deleting user profile:", profileError)
      // Continue to try deleting auth user even if profile deletion fails
    }

    // Delete auth user
    const { error: authError } = await adminClient.auth.admin.deleteUser(id)

    if (authError) {
      console.error("Error deleting auth user:", authError)
      return NextResponse.json(
        { error: authError.message || "Failed to delete user" },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error deleting user:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete user" },
      { status: 500 }
    )
  }
}
