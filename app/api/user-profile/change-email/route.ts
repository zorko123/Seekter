import { NextRequest, NextResponse } from "next/server"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"

// POST - Request email change (sends confirmation email)
export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const { newEmail } = body

    if (!newEmail || typeof newEmail !== "string") {
      return NextResponse.json(
        { error: "Valid email is required" },
        { status: 400 }
      )
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(newEmail)) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 }
      )
    }

    // Get current user to check if email is different
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 401 }
      )
    }

    if (user.email === newEmail) {
      return NextResponse.json(
        { error: "New email must be different from current email" },
        { status: 400 }
      )
    }

    // Origin so the confirmation email redirects to our callback (then we send to /settings?email_changed=1)
    const origin = request.headers.get("x-forwarded-host")
      ? `${request.headers.get("x-forwarded-proto") ?? "https"}://${request.headers.get("x-forwarded-host")}`
      : new URL(request.url).origin
    const redirectTo = `${origin}/auth/callback`

    // Update email - Supabase sends confirmation email; link must redirect to /auth/callback so we can apply session and redirect to settings
    const { error: updateError } = await supabase.auth.updateUser(
      { email: newEmail },
      { emailRedirectTo: redirectTo }
    )

    if (updateError) {
      console.error("Email update error:", updateError)
      return NextResponse.json(
        { error: updateError.message || "Failed to update email" },
        { status: getErrorStatus(updateError) }
      )
    }

    return NextResponse.json({ 
      success: true,
      message: "Confirmation email sent. Please check your new email to confirm the change."
    })
  } catch (error: any) {
    console.error("Email change error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to change email" },
      { status: getErrorStatus(error) }
    )
  }
}
