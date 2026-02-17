"use client"

import { useState, useEffect, useRef, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/contexts/AuthContext"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Turnstile, useShowTurnstile, type TurnstileRefInstance } from "@/components/ui/turnstile"
import { showToast } from "@/lib/utils/toast"
import { Loader2, Eye, EyeOff, CheckCircle2 } from "lucide-react"

function SignInForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isMagicLinkLoading, setIsMagicLinkLoading] = useState(false)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const turnstileRef = useRef<TurnstileRefInstance>(null)
  const showTurnstile = useShowTurnstile()
  const { user, signIn, signInWithMagicLink } = useAuth()
  const searchParams = useSearchParams()

  // After email confirmation: show message; if already logged in, send to app
  useEffect(() => {
    if (searchParams.get("confirmed") !== "1") return
    showToast("Email confirmed! You can sign in below.", "success")
    if (user) {
      window.location.href = "/pricing"
    }
  }, [searchParams, user])

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    try {
      const redirectParam = searchParams.get("redirect")
      await signIn(email, password, redirectParam || "/find-websites", captchaToken ?? undefined)
      turnstileRef.current?.reset()
      setCaptchaToken(null)
      showToast("Successfully signed in!", "success")
      // Redirect happens in signIn function via window.location
    } catch (error: any) {
      showToast(error.message || "Failed to sign in", "error")
      turnstileRef.current?.reset()
      setCaptchaToken(null)
      setIsLoading(false)
    }
  }

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) {
      showToast("Please enter your email address", "error")
      return
    }
    setIsMagicLinkLoading(true)
    try {
      await signInWithMagicLink(email, captchaToken ?? undefined)
      turnstileRef.current?.reset()
      setCaptchaToken(null)
      showToast("Check your email for the magic link!", "success")
    } catch (error: any) {
      showToast(error.message || "Failed to send magic link", "error")
    } finally {
      setIsMagicLinkLoading(false)
    }
  }

  const isConfirmed = searchParams.get("confirmed") === "1"

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold">Welcome back</CardTitle>
          <CardDescription>
            Sign in to your Seekter account to continue
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isConfirmed && (
            <div className="flex items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-2 text-sm text-green-700 dark:text-green-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Your email is confirmed. Sign in below to continue.</span>
            </div>
          )}
          <form onSubmit={handleSignIn} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isLoading || isMagicLinkLoading}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link 
                  href="/forgot-password" 
                  className="text-sm text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={isLoading || isMagicLinkLoading}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  disabled={isLoading || isMagicLinkLoading}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
            {showTurnstile && (
              <Turnstile
                ref={turnstileRef}
                onVerify={setCaptchaToken}
                onExpire={() => setCaptchaToken(null)}
              />
            )}
            <Button
              type="submit"
              className="w-full"
              disabled={isLoading || isMagicLinkLoading || (showTurnstile && !captchaToken)}
            >
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {showTurnstile && !captchaToken ? "Verifying…" : "Sign in"}
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">
                Or continue with
              </span>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleMagicLink}
            disabled={isLoading || isMagicLinkLoading || (showTurnstile && !captchaToken)}
          >
            {isMagicLinkLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {showTurnstile && !captchaToken ? "Verifying…" : "Send magic link"}
          </Button>

          <div className="text-center text-sm">
            <span className="text-muted-foreground">Don't have an account? </span>
            <Link href="/sign-up" className="text-primary hover:underline">
              Sign up
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <SignInForm />
    </Suspense>
  )
}
