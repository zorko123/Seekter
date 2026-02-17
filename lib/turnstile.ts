const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"

export interface TurnstileVerifyResult {
  success: boolean
  "error-codes"?: string[]
  challenge_ts?: string
  hostname?: string
}

/**
 * Verify a Turnstile token server-side. Use TURNSTILE_SECRET_KEY (same key works for forms;
 * Supabase Auth uses its own secret in the dashboard).
 * If TURNSTILE_SECRET_KEY is not set, returns true so forms still work in dev.
 */
export async function verifyTurnstileToken(token: string | null | undefined): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return true
  if (!token?.trim()) return false

  const res = await fetch(TURNSTILE_VERIFY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ secret, response: token }),
  })
  if (!res.ok) return false
  const data: TurnstileVerifyResult = await res.json()
  return data.success === true
}
