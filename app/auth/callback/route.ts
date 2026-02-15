import { createServerClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { hasActiveSubscription } from "@/lib/subscription/has-active-subscription"

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get("code")
  const origin = requestUrl.origin

  if (code) {
    const cookieStore = await cookies()
    const supabase = await createServerClient()
    await supabase.auth.exchangeCodeForSession(code)
  }

  // Check subscription status server-side and redirect directly
  // This avoids the client-side redirect loop through check-subscription
  try {
    const supabase = await createServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user) {
      const hasActive = await hasActiveSubscription(user.id)
      if (hasActive) {
        return NextResponse.redirect(`${origin}/find-websites`)
      } else {
        return NextResponse.redirect(`${origin}/pricing`)
      }
    } else {
      // If no user, redirect to sign-in
      return NextResponse.redirect(`${origin}/sign-in`)
    }
  } catch (error) {
    console.error("Error checking subscription in auth callback:", error)
    // On error, redirect to pricing (safe default)
    return NextResponse.redirect(`${origin}/pricing`)
  }
}

