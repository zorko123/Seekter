import { createServerClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { hasActiveSubscription } from "@/lib/subscription/has-active-subscription"

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get("code")
  const type = requestUrl.searchParams.get("type") // recovery | email_change | signup | magiclink
  const origin = requestUrl.origin

  if (code) {
    const supabase = await createServerClient()
    await supabase.auth.exchangeCodeForSession(code)
  }

  // After password recovery, user must set a new password on /reset-password
  if (type === "recovery") {
    return NextResponse.redirect(`${origin}/reset-password`)
  }

  // After email change confirmation, send to settings
  if (type === "email_change") {
    return NextResponse.redirect(`${origin}/settings?email_changed=1`)
  }

  // After signup email confirmation: send to sign-in with success param (they may already have session)
  if (type === "signup") {
    return NextResponse.redirect(`${origin}/sign-in?confirmed=1`)
  }

  // Magic link / other: check subscription and redirect into app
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
      return NextResponse.redirect(`${origin}/sign-in`)
    }
  } catch (error) {
    console.error("Error checking subscription in auth callback:", error)
    return NextResponse.redirect(`${origin}/sign-in`)
  }
}

