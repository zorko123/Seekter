"use client"

import { useState, useEffect, Suspense } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { useRouter, useSearchParams } from "next/navigation"
import { PLANS, type PlanId, type BillingInterval } from "@/lib/subscription/plans"
import { isUpgrade, isDowngrade } from "@/lib/subscription/plan-comparison"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Check, ArrowRight, X } from "lucide-react"
import { showToast } from "@/lib/utils/toast"
import { cn } from "@/lib/utils"
import posthog from "posthog-js"

function PricingContent() {
  const { user } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [billingInterval, setBillingInterval] = useState<BillingInterval>("monthly")
  const [loadingPlan, setLoadingPlan] = useState<PlanId | null>(null)
  const [discountCode, setDiscountCode] = useState<string | null>(null)
  const [currentSubscription, setCurrentSubscription] = useState<{
    planId: PlanId | null
    interval: BillingInterval | null
    hasEverHadPaid: boolean
    pendingDowngradeTo: PlanId | null
    pendingDowngradeInterval: BillingInterval | null
    isNewUser: boolean
    isOnTrial: boolean
    isTrialExpired: boolean
  } | null>(null)
  const [loadingSubscription, setLoadingSubscription] = useState(true)
  const [cancellingDowngrade, setCancellingDowngrade] = useState(false)

  // Fetch current subscription status
  useEffect(() => {
    if (!user) {
      setLoadingSubscription(false)
      return
    }

    const fetchSubscription = async () => {
      try {
        const response = await fetch("/api/subscription/status")
        if (response.ok) {
          const data = await response.json()
          setCurrentSubscription({
            planId: data.subscription?.type || null,
            interval: data.subscription?.billingInterval || null,
            hasEverHadPaid: data.subscription?.hasEverHadPaid || false,
            pendingDowngradeTo: data.subscription?.pendingDowngradeTo || null,
            pendingDowngradeInterval: data.subscription?.pendingDowngradeInterval || null,
            isNewUser: data.subscription?.isNewUser || false,
            isOnTrial: data.subscription?.isTrialActive || false,
            isTrialExpired: data.subscription?.isTrialExpired || false,
          })
        }
      } catch (error) {
        console.error("Failed to fetch subscription:", error)
      } finally {
        setLoadingSubscription(false)
      }
    }

    fetchSubscription()
  }, [user])

  // Handle cancel downgrade
  const handleCancelDowngrade = async () => {
    if (!currentSubscription?.pendingDowngradeTo) return
    
    setCancellingDowngrade(true)
    try {
      const response = await fetch("/api/dodo-payments/cancel-downgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Failed to cancel downgrade")
      }

      showToast("Downgrade cancelled successfully", "success")
      
      // Clear caches
      if (typeof window !== "undefined") {
        sessionStorage.clear()
        localStorage.removeItem("subscription_data")
        localStorage.removeItem("subscription_loaded")
      }
      
      // Redirect to settings page
      router.push("/settings?downgrade_cancelled=true&t=" + Date.now())
    } catch (error: any) {
      console.error("Error cancelling downgrade:", error)
      showToast(error.message || "Failed to cancel downgrade", "error")
    } finally {
      setCancellingDowngrade(false)
    }
  }

  // Handle canceled checkout, expired subscription, and on_hold status
  useEffect(() => {
    const canceled = searchParams.get("canceled")
    if (canceled === "true") {
      showToast("Checkout was canceled. You can try again anytime.", "info")
      // Remove the query parameter from URL
      window.history.replaceState({}, "", "/pricing")
    }
    
    const expired = searchParams.get("expired")
    if (expired === "true") {
      showToast("Your subscription has expired or been cancelled. Please select a plan to continue.", "error")
      // Remove the query parameter from URL
      window.history.replaceState({}, "", "/pricing")
    }

    const onHold = searchParams.get("on_hold")
    if (onHold === "true") {
      showToast("Your subscription is on hold. Please update your payment method to reactivate.", "error")
      // Remove the query parameter from URL
      window.history.replaceState({}, "", "/pricing")
    }

    // Check for discount code from affiliate link or URL parameter
    const codeFromUrl = searchParams.get("discount") || searchParams.get("code")
    if (codeFromUrl) {
      setDiscountCode(codeFromUrl)
      // Store in sessionStorage so it persists across navigation
      if (typeof window !== "undefined") {
        sessionStorage.setItem("affiliate_discount_code", codeFromUrl)
      }
    } else {
      // Check sessionStorage for previously stored discount code
      if (typeof window !== "undefined") {
        const storedCode = sessionStorage.getItem("affiliate_discount_code")
        if (storedCode) {
          setDiscountCode(storedCode)
        }
      }
    }
  }, [searchParams])

  const handleUpgradeFromTrial = async (planId: PlanId, interval: BillingInterval) => {
    if (!user) {
      showToast("Please sign in to upgrade", "error")
      router.push("/sign-in")
      return
    }

    setLoadingPlan(planId)
    try {
      const response = await fetch("/api/dodo-payments/upgrade-from-trial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interval }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to upgrade subscription")
      }

      if (data.success && data.url) {
        try {
          posthog.capture("Checkout started", { plan_id: "starter", interval, source: "upgrade_from_trial" })
        } catch (_) {}
        showToast("Redirecting to checkout...", "success")
        window.location.href = data.url
        return
      }
      if (data.success && !data.url) {
        try {
          posthog.capture("Upgraded from trial to paid", { plan_id: "starter", interval })
        } catch (_) {}
        showToast("Processing your upgrade...", "success")
        setTimeout(() => router.push("/settings?upgrade=success"), 12000)
        setLoadingPlan(null)
        return
      }

      throw new Error("Unexpected response from server")
    } catch (error: any) {
      console.error("Error:", error)
      showToast(error.message || "Failed to upgrade subscription", "error")
      setLoadingPlan(null)
    }
  }

  const handleSubscribe = async (planId: PlanId) => {
    if (!user) {
      showToast("Please sign in to subscribe", "error")
      router.push("/sign-in")
      return
    }

    // Check if user already has a subscription (has a planId and it's not null)
    const hasExistingSubscription = !!(currentSubscription?.planId && currentSubscription.planId !== null)

    // If user has existing subscription, check if it's an upgrade or downgrade
    if (hasExistingSubscription && currentSubscription?.planId) {
      const planUpgrade = isUpgrade(currentSubscription.planId, planId)
      const planDowngrade = isDowngrade(currentSubscription.planId, planId)
      
      // Check if it's a billing interval upgrade (monthly to yearly)
      const isBillingUpgrade = currentSubscription.interval === "monthly" && billingInterval === "yearly"
      
      // Check if it's yearly to yearly upgrade (should use change-plan with difference billing)
      const isYearlyToYearlyUpgrade = currentSubscription.interval === "yearly" && 
                                       billingInterval === "yearly" && 
                                       planUpgrade
      
      // All upgrades use change-plan (no new checkout; Dodo charges on existing subscription)
      // Yearly→yearly: difference_immediately; monthly→monthly: full_immediately; else prorated_immediately
      if (isYearlyToYearlyUpgrade || planUpgrade || isBillingUpgrade) {
        setLoadingPlan(planId)
        try {
          const response = await fetch("/api/dodo-payments/change-plan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              planId,
              interval: billingInterval,
              discountCode: discountCode || undefined,
            }),
          })

          let data: any = {}
          try {
            const text = await response.text()
            if (text && text.trim()) {
              data = JSON.parse(text)
            }
          } catch (parseError) {
            if (response.ok) {
              data = { success: true }
            } else {
              throw new Error("Failed to change plan")
            }
          }

          if (!response.ok) {
            throw new Error(data.error || "Failed to change plan")
          }

          showToast(
            isYearlyToYearlyUpgrade
              ? "Plan upgraded! You've been charged the difference for the remaining period."
              : "Plan upgraded successfully! Your subscription has been updated.",
            "success"
          )
          
          if (typeof window !== "undefined") {
            sessionStorage.clear()
            localStorage.removeItem("subscription_data")
            localStorage.removeItem("subscription_loaded")
          }
          
          router.push("/settings?plan_changed=true&t=" + Date.now())
          setLoadingPlan(null)
        } catch (error: any) {
          console.error("Error:", error)
          showToast(error.message || "Failed to change plan", "error")
          setLoadingPlan(null)
        }
        return
      } else if (planDowngrade) {
        // Downgrade: use change-plan API (schedules for next billing cycle)
        setLoadingPlan(planId)
        try {
          const response = await fetch("/api/dodo-payments/change-plan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              planId,
              interval: billingInterval,
              discountCode: discountCode || undefined,
            }),
          })

          let data: any = {}
          try {
            const text = await response.text()
            if (text && text.trim()) {
              data = JSON.parse(text)
            }
          } catch (parseError) {
            if (response.ok) {
              data = { success: true }
            } else {
              throw new Error("Failed to change plan")
            }
          }

          if (!response.ok) {
            throw new Error(data.error || "Failed to change plan")
          }

          showToast("Plan change scheduled! Your subscription will be updated at the next billing cycle.", "success")
          
          // Clear all caches and force refresh on redirect
          if (typeof window !== "undefined") {
            sessionStorage.clear()
            localStorage.removeItem("subscription_data")
            localStorage.removeItem("subscription_loaded")
          }
          
          // Redirect to settings page with cache busting
          router.push("/settings?plan_changed=true&t=" + Date.now())
          
          setLoadingPlan(null)
        } catch (error: any) {
          console.error("Error:", error)
          showToast(error.message || "Failed to change plan", "error")
          setLoadingPlan(null)
        }
        return
      } else {
        // Same plan, different interval - monthly to yearly use change-plan; yearly to monthly use change-plan
        if (currentSubscription.interval === "monthly" && billingInterval === "yearly") {
          setLoadingPlan(planId)
          try {
            const response = await fetch("/api/dodo-payments/change-plan", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                planId,
                interval: billingInterval,
                discountCode: discountCode || undefined,
              }),
            })
            let data: any = {}
            try {
              const text = await response.text()
              if (text && text.trim()) data = JSON.parse(text)
            } catch {
              if (response.ok) data = { success: true }
              else throw new Error("Failed to change plan")
            }
            if (!response.ok) throw new Error(data.error || "Failed to change plan")
            showToast("Billing updated to yearly. Your subscription has been updated.", "success")
            if (typeof window !== "undefined") {
              sessionStorage.clear()
              localStorage.removeItem("subscription_data")
              localStorage.removeItem("subscription_loaded")
            }
            router.push("/settings?plan_changed=true&t=" + Date.now())
            setLoadingPlan(null)
          } catch (error: any) {
            console.error("Error:", error)
            showToast(error.message || "Failed to change plan", "error")
            setLoadingPlan(null)
          }
          return
        } else {
          // Yearly to monthly or same plan: use change-plan API
          setLoadingPlan(planId)
          try {
            const response = await fetch("/api/dodo-payments/change-plan", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                planId,
                interval: billingInterval,
                discountCode: discountCode || undefined,
              }),
            })

            let data: any = {}
            try {
              const text = await response.text()
              if (text && text.trim()) {
                data = JSON.parse(text)
              }
            } catch (parseError) {
              if (response.ok) {
                data = { success: true }
              } else {
                throw new Error("Failed to change plan")
              }
            }

            if (!response.ok) {
              throw new Error(data.error || "Failed to change plan")
            }

            showToast("Plan changed successfully! Your subscription will be updated shortly.", "success")
            
            if (typeof window !== "undefined") {
              sessionStorage.clear()
              localStorage.removeItem("subscription_data")
              localStorage.removeItem("subscription_loaded")
            }
            
            router.push("/settings?plan_changed=true&t=" + Date.now())
            
            setLoadingPlan(null)
          } catch (error: any) {
            console.error("Error:", error)
            showToast(error.message || "Failed to change plan", "error")
            setLoadingPlan(null)
          }
          return
        }
      }
    }

    // New subscription - create checkout (Starter includes 7-day trial in Dodo)
    setLoadingPlan(planId)
    try {
      const response = await fetch("/api/dodo-payments/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId,
          interval: billingInterval,
          discountCode: discountCode || undefined,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to create checkout session")
      }

      if (data.url) {
        try {
          posthog.capture("Checkout started", { plan_id: planId, interval: billingInterval })
        } catch (_) {}
        window.location.href = data.url
      } else {
        throw new Error("No checkout URL returned")
      }
    } catch (error: any) {
      console.error("Error:", error)
      showToast(error.message || "Failed to start checkout", "error")
      setLoadingPlan(null)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-6xl space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold">Choose Your Plan</h1>
        </div>

        {/* Billing Toggle */}
        <div className="flex items-center justify-center gap-4">
          <span className={cn("text-sm", billingInterval === "monthly" && "font-semibold")}>
            Monthly
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setBillingInterval(billingInterval === "monthly" ? "yearly" : "monthly")}
            className="relative w-14 h-7"
          >
            <span
              className={cn(
                "absolute left-1 top-1 h-5 w-5 rounded-full bg-primary transition-transform",
                billingInterval === "yearly" && "translate-x-7"
              )}
            />
          </Button>
          <span className={cn("text-sm", billingInterval === "yearly" && "font-semibold")}>
            Yearly
            <Badge variant="secondary" className="ml-2">
              2 months free
            </Badge>
          </span>
        </div>

        {/* Discount Code Badge */}
        {discountCode && (
          <div className="text-center">
            <Badge variant="outline" className="text-sm">
              Discount code applied: {discountCode}
            </Badge>
          </div>
        )}

        {/* Pricing Cards */}
        <div className="grid gap-6 md:grid-cols-3 mt-16">
          {Object.values(PLANS).map((plan) => {
            const price = billingInterval === "monthly" ? plan.monthlyPrice : plan.yearlyPrice
            const isPopular = plan.badge === "Best value"

            return (
              <Card
                key={plan.id}
                className={cn(
                  "relative",
                  isPopular && "border-primary shadow-lg scale-105"
                )}
              >
                {isPopular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                    <Badge className="bg-primary">{plan.badge}</Badge>
                  </div>
                )}
                <CardHeader>
                  <CardTitle className="text-2xl">{plan.name}</CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="mt-4">
                    <span className="text-4xl font-bold">${price}</span>
                    <span className="text-muted-foreground">/{billingInterval === "monthly" ? "month" : "year"}</span>
                  </div>
                  {billingInterval === "yearly" && (
                    <p className="text-sm text-muted-foreground mt-2">
                      ${(plan.yearlyPrice / 12).toFixed(2)}/month billed annually
                    </p>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-2">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Check className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                        <span className="text-sm">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  {loadingSubscription ? (
                    <Button className="w-full" disabled>
                      Loading...
                    </Button>
                  ) : currentSubscription?.planId !== null && 
                      currentSubscription?.planId === plan.id && 
                      currentSubscription?.interval === billingInterval ? (
                    <>
                      <Button className="w-full bg-gray-600 text-gray-300 hover:bg-gray-600 cursor-not-allowed" disabled>
                        {plan.id === "starter" && currentSubscription?.isOnTrial ? "Currently Trial" : "Current Plan"}
                      </Button>
                      {/* Show Upgrade Now if user is on trial or trial expired */}
                      {(currentSubscription?.isOnTrial || currentSubscription?.isTrialExpired) && plan.id === "starter" && (
                        <Button
                          className="w-full mt-2 bg-primary hover:bg-primary/90"
                          onClick={() => handleUpgradeFromTrial(plan.id, billingInterval)}
                          disabled={loadingPlan === plan.id}
                        >
                          {loadingPlan === plan.id ? "Loading..." : "Upgrade Now"}
                        </Button>
                      )}
                    </>
                  ) : currentSubscription?.pendingDowngradeTo === plan.id &&
                      currentSubscription?.pendingDowngradeInterval === billingInterval ? (
                    <>
                      <Button className="w-full bg-gray-700 text-gray-300 hover:bg-gray-700 cursor-not-allowed" disabled>
                        Scheduled for it
                      </Button>
                      <Button
                        className="w-full mt-2"
                        variant="outline"
                        size="sm"
                        onClick={() => handleCancelDowngrade()}
                      >
                        Cancel Downgrade
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        className="w-full bg-primary hover:bg-primary/90"
                        onClick={() => handleSubscribe(plan.id)}
                        disabled={loadingPlan === plan.id || cancellingDowngrade}
                      >
                        {loadingPlan === plan.id
                          ? "Loading..."
                          : currentSubscription?.planId != null
                          ? "Change Plan"
                          : plan.id === "starter" && !currentSubscription?.hasEverHadPaid
                          ? "Start Free Trial"
                          : "Start Now"}
                      </Button>
                      {plan.id === "starter" && !currentSubscription?.hasEverHadPaid && (
                        <p className="text-xs text-center text-muted-foreground">
                          7-day free trial • Payment method required • Cancel anytime
                        </p>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>

        {currentSubscription?.isNewUser && (
          <div className="text-center">
            <p className="text-sm text-muted-foreground">
              Starter plan includes 7-day free trial with limited usage. Payment method required to start trial.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default function PricingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <PricingContent />
    </Suspense>
  )
}
