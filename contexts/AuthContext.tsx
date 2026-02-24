"use client"

import { createContext, useContext, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase/client"
import type { User } from "@supabase/supabase-js"
import posthog from "posthog-js"

/** On local dev we never send captcha to Supabase so auth works with CAPTCHA disabled locally. */
function isLocalDev(): boolean {
  if (typeof window === "undefined") return false
  const h = window.location.hostname
  return h === "localhost" || h === "127.0.0.1"
}

interface AuthContextType {
  user: User | null
  loading: boolean
  signIn: (email: string, password: string, redirectTo?: string, captchaToken?: string) => Promise<void>
  signUp: (email: string, password: string, name?: string, captchaToken?: string) => Promise<void>
  signInWithMagicLink: (email: string, captchaToken?: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return

    if (user) {
      try {
        posthog.identify(user.id, {
          email: user.email,
        })
      } catch (err) {
        console.error("PostHog identify failed:", err)
      }
    } else {
      // Clear identity on sign-out
      posthog.reset()
    }
  }, [user])

  const signIn = async (email: string, password: string, redirectTo: string = "/pricing", captchaToken?: string) => {
    const token = isLocalDev() ? undefined : captchaToken
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
      options: token ? { captchaToken: token } : undefined,
    })
    if (error) throw error
    
    if (!data.session) {
      throw new Error("No session returned from sign in")
    }
    
    // Update user state
    setUser(data.session.user)
    setLoading(false)
    
    // Check subscription status and redirect accordingly
    // This avoids the redirect loop through check-subscription
    try {
      const response = await fetch("/api/subscription/has-active")
      if (response.ok) {
        const data = await response.json()
        if (data.hasActive) {
          // User has active subscription, redirect to find-websites
          window.location.href = "/find-websites"
        } else {
          // No active subscription, redirect to pricing or provided redirect
          window.location.href = redirectTo
        }
      } else {
        // If check fails, use provided redirect or default to pricing
        window.location.href = redirectTo
      }
    } catch (error) {
      console.error("Error checking subscription after sign in:", error)
      // On error, use provided redirect or default to pricing
      window.location.href = redirectTo
    }
  }

  const signUp = async (email: string, password: string, name?: string, captchaToken?: string) => {
    const token = isLocalDev() ? undefined : captchaToken
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/email-confirmed`,
        data: {
          name: name || null,
        },
        ...(token && { captchaToken: token }),
      },
    })
    if (error) throw error
    
    // Create or update user profile with name
    if (data.user && name) {
      const { error: profileError } = await supabase
        .from("user_profiles")
        .upsert({
          user_id: data.user.id,
          name: name,
        }, {
          onConflict: "user_id"
        })
      
      if (profileError) {
        console.error("Error creating user profile:", profileError)
        // Don't throw - profile will be created by trigger if it fails
      }
    }
    
    // If user is automatically signed in (email confirmation disabled), sign them out
    // and redirect to sign-in page
    if (data.user && data.session) {
      // Sign out the automatically created session
      await supabase.auth.signOut()
      setUser(null)
      setLoading(false)
    }
    
    // Always redirect to sign-in page after sign-up
    // User will need to sign in manually
  }

  const signInWithMagicLink = async (email: string, captchaToken?: string) => {
    const token = isLocalDev() ? undefined : captchaToken
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        ...(token && { captchaToken: token }),
      },
    })
    if (error) throw error
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    router.push("/sign-in")
    router.refresh()
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, signIn, signUp, signInWithMagicLink, signOut }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}

