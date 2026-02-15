import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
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
    const { status } = body

    if (!status || !["active", "inactive", "invited", "suspended"].includes(status)) {
      return NextResponse.json(
        { error: "Invalid status" },
        { status: 400 }
      )
    }

    // TODO: Update user status in database
    // For now, this is a placeholder
    // You would need to add a status field to user_profiles or create a separate table

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error updating user status:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update user status" },
      { status: 500 }
    )
  }
}
