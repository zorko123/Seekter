import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

export async function POST(request: NextRequest) {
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
    const { email, role, description } = body

    if (!email || !role) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    // TODO: Send invitation email
    // For now, just return success
    // In production, you would:
    // 1. Generate an invitation token
    // 2. Send email with invitation link
    // 3. Store invitation in database

    return NextResponse.json({ 
      success: true, 
      message: "Invitation sent (mock - implement email sending)" 
    })
  } catch (error: any) {
    console.error("Error inviting user:", error)
    return NextResponse.json(
      { error: error.message || "Failed to invite user" },
      { status: 500 }
    )
  }
}
