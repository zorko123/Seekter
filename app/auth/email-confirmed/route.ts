import { createServerClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

/**
 * Dedicated handler for signup email confirmation.
 * Link in "Confirm your email" points here so we don't rely on type=signup in the callback.
 * Exchanges the code for a session, then redirects to the success page.
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get("code")
  const origin = requestUrl.origin

  if (code) {
    const supabase = await createServerClient()
    await supabase.auth.exchangeCodeForSession(code)
  }

  return NextResponse.redirect(`${origin}/email-confirmed`)
}
