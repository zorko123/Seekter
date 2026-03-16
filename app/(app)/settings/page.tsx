"use client"

import { useState, useEffect, useRef, useMemo, useCallback, Suspense } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { SearchableSelect } from "@/components/app/SearchableSelect"
import { updateSettings } from "@/lib/api/settings"
import { getUserProfile, updateUserProfile, changeEmail } from "@/lib/api/user-profile"
import { getSubscriptionStatus } from "@/lib/api/subscription"
import { getAllowedAiModelsForPlan, getDefaultAiModelForPlan } from "@/lib/subscription/ai-model-limits"
import { useSettings } from "@/lib/swr/hooks"
import { useAuth } from "@/contexts/AuthContext"
import { showToast } from "@/lib/utils/toast"
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Info, ExternalLink } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import posthog from "posthog-js"
import type { AIModel } from "@/lib/seekter/types"

// Platform options for settings
const platformOptions = [
  { value: "all", label: "Any" },
  { value: "Webflow", label: "Webflow" },
  { value: "WordPress", label: "WordPress" },
  { value: "Wix", label: "Wix" },
  { value: "Framer", label: "Framer" },
  { value: "Squarespace", label: "Squarespace" },
  { value: "Shopify", label: "Shopify" },
  { value: "Bubble", label: "Bubble" },
  { value: "Adalo", label: "Adalo" },
  { value: "Glide", label: "Glide" },
  { value: "Softr", label: "Softr" },
  { value: "Carrd", label: "Carrd" },
  { value: "Notion", label: "Notion" },
  { value: "Airtable", label: "Airtable" },
  { value: "Zapier", label: "Zapier" },
  { value: "Make", label: "Make (Integromat)" },
  { value: "Drupal", label: "Drupal" },
  { value: "Joomla", label: "Joomla" },
  { value: "Magento", label: "Magento" },
  { value: "PrestaShop", label: "PrestaShop" },
  { value: "WooCommerce", label: "WooCommerce" },
  { value: "BigCommerce", label: "BigCommerce" },
  { value: "Ghost", label: "Ghost" },
  { value: "Strapi", label: "Strapi" },
  { value: "Contentful", label: "Contentful" },
  { value: "Sanity", label: "Sanity" },
  { value: "Other", label: "Other" },
]

// Focus area options for AI preferences
const focusAreaOptions = [
  { value: "all", label: "All Areas" },
  { value: "design", label: "Design" },
  { value: "performance", label: "Performance" },
  { value: "seo", label: "SEO" },
  { value: "conversion", label: "Conversion" },
  { value: "mobile", label: "Mobile Optimization" },
  { value: "accessibility", label: "Accessibility" },
  { value: "security", label: "Security" },
  { value: "content", label: "Content Strategy" },
  { value: "branding", label: "Branding" },
  { value: "user-experience", label: "User Experience (UX)" },
  { value: "user-interface", label: "User Interface (UI)" },
  { value: "ecommerce", label: "E-commerce" },
  { value: "analytics", label: "Analytics & Tracking" },
  { value: "integration", label: "Third-party Integrations" },
  { value: "maintenance", label: "Maintenance & Updates" },
  { value: "migration", label: "Platform Migration" },
  { value: "speed", label: "Page Speed" },
  { value: "hosting", label: "Hosting & Infrastructure" },
]

// AI Model options with descriptions (OpenAI only)
const aiModelOptions: Array<{
  value: AIModel
  label: string
  description?: string
  badge?: string
}> = [
  {
    value: "gpt-5.2-pro",
    label: "GPT-5.2 Pro",
    description: "Latest and most capable model. Best for complex lead analysis and detailed insights.",
    badge: "Latest & Best",
  },
  {
    value: "gpt-5.2",
    label: "GPT-5.2",
    description: "High-performance model for accurate lead scoring and comprehensive analysis.",
  },
  {
    value: "gpt-5.2-mini",
    label: "GPT-5.2 Mini",
    description: "Fast and efficient for quick insights. Great for high-volume lead processing.",
  },
  {
    value: "gpt-4.1",
    label: "GPT-4.1",
    description: "Reliable model with proven performance for consistent lead analysis.",
  },
  {
    value: "gpt-4.1-mini",
    label: "GPT-4.1 Mini",
    description: "Quick responses for rapid lead qualification and basic insights.",
  },
  {
    value: "auto",
    label: "Auto",
  },
]

// Get label for a model value
function getModelLabel(value: string): string {
  const model = aiModelOptions.find((m) => m.value === value)
  return model?.label || value
}

// Module-level cache: subscription loads once per full page load. Alt-tab / parent re-renders
// can remount the card; we restore from cache instead of refetching.
let subscriptionLoadedOnce = false
let subscriptionDataCache: Awaited<ReturnType<typeof getSubscriptionStatus>> | null = null

function SettingsContent() {
  // Use SWR for settings - cached and deduplicated
  const { settings, isLoading, mutate: mutateSettings } = useSettings()
  const { user } = useAuth()
  const searchParams = useSearchParams()
  const router = useRouter()
  
  const initializedRef = useRef(false)
  const profileInitializedRef = useRef(false)
  const successHandledRef = useRef(false)
  
  // After email change confirmation, show success and clean URL
  useEffect(() => {
    if (searchParams.get("email_changed") === "1" && typeof window !== "undefined") {
      showToast("Email updated successfully.", "success")
      window.history.replaceState({}, "", "/settings")
    }
  }, [searchParams])

  // Force refresh subscription data when plan_changed query param is present
  useEffect(() => {
    const planChanged = searchParams.get("plan_changed")
    if (planChanged === "true" && typeof window !== "undefined") {
      // Clear all subscription caches
      sessionStorage.removeItem("subscription_loaded")
      sessionStorage.removeItem("subscription_data")
      sessionStorage.setItem("subscription_should_reload", "true")
      // Remove query param
      window.history.replaceState({}, "", "/settings")
    }
  }, [searchParams])

  // When landing with ?upgrade=success, clear subscription cache so first fetch is fresh (no reload)
  useEffect(() => {
    if (typeof window === "undefined") return
    if (searchParams.get("upgrade") !== "success") return
    sessionStorage.removeItem("subscription_loaded")
    sessionStorage.removeItem("subscription_data")
    subscriptionDataCache = null
    subscriptionLoadedOnce = false
  }, [searchParams])
  
  const [defaultPlatform, setDefaultPlatform] = useState("all")
  const [focusArea, setFocusArea] = useState("all")
  const [defaultMaxResults, setDefaultMaxResults] = useState(20)
  const [maxWebsiteResults, setMaxWebsiteResults] = useState<number | null>(null)
  const [maxClientResults, setMaxClientResults] = useState<number | null>(null)
  const [aiTone, setAiTone] = useState("professional")
  const [aiServiceExpertise, setAiServiceExpertise] = useState("")
  const [aiModel, setAiModel] = useState<AIModel>("auto")
  const [isSavingSearch, setIsSavingSearch] = useState(false)
  const [isSavingAI, setIsSavingAI] = useState(false)
  
  // Profile state
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [newEmail, setNewEmail] = useState("")
  const [isAdmin, setIsAdmin] = useState(false)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [isChangingEmail, setIsChangingEmail] = useState(false)
  const [isLoadingProfile, setIsLoadingProfile] = useState(true)


  // Load subscription limits and type - ONLY ONCE on mount
  const [subscriptionType, setSubscriptionType] = useState<string | null>(null)
  const limitsLoadedRef = useRef(false)
  useEffect(() => {
    if (limitsLoadedRef.current) return
    limitsLoadedRef.current = true
    
    const loadLimits = async () => {
      try {
        const subscriptionData = await getSubscriptionStatus()
        const websiteMax = subscriptionData.limits.websiteMaxLeadsPerScan
        const clientMax = subscriptionData.limits.clientMaxLeadsPerScan
        setMaxWebsiteResults(websiteMax === null || websiteMax === Infinity ? null : websiteMax)
        setMaxClientResults(clientMax === null || clientMax === Infinity ? null : clientMax)
        setSubscriptionType(subscriptionData.subscription.type)
      } catch (error) {
        console.error("Failed to load subscription limits:", error)
      }
    }
    loadLimits()
  }, [])

  // Initialize local state from SWR only once
  useEffect(() => {
    if (settings && !initializedRef.current) {
      initializedRef.current = true
      // Set default based on plan
      if (isAdmin) {
        // Admin: use saved value or default to 20
        setDefaultMaxResults(settings.defaultMaxResults || 20)
      } else if (subscriptionType === "starter" || subscriptionType === "early_adopter") {
        // Starter / Early Adopter: use saved value or default to 10 (max 10)
        const maxAllowed = 10
        const savedValue = settings.defaultMaxResults || 10
        setDefaultMaxResults(Math.min(maxAllowed, Math.max(1, savedValue)))
      } else if (subscriptionType === "growth" || subscriptionType === "business") {
        // Growth/Business: use saved value or default to 10 (1-15)
        const maxAllowed = maxWebsiteResults || 15
        const savedValue = settings.defaultMaxResults || 10
        setDefaultMaxResults(Math.min(maxAllowed, Math.max(1, savedValue)))
      } else {
        // Trial or other: use saved value or maxAllowed
        const maxAllowed = maxWebsiteResults || 20
        setDefaultMaxResults(Math.min(maxAllowed, Math.max(1, settings.defaultMaxResults || maxAllowed)))
      }
      setDefaultPlatform(settings.defaultPlatform || "all")
      setAiTone(settings.aiTone)
      setFocusArea(settings.aiFocusArea)
      setAiServiceExpertise(settings.aiServiceExpertise || "")
      // Map old model names to new ones
      const modelMapping: Record<string, AIModel> = {
        "gpt-5.2-chat-latest": "gpt-5.2",
        "gpt-5.2-instant": "gpt-5.2-mini",
        "gpt-5.2-thinking": "gpt-5.2-pro",
        "gpt-4o": "gpt-4.1",
        "gpt-4-turbo": "gpt-4.1",
        "auto": "gpt-5.2-pro",
      }
      const savedModel = settings.aiModel as string
      const mappedModel = modelMapping[savedModel] || savedModel
      const allowed = getAllowedAiModelsForPlan(subscriptionType, isAdmin)
      const validModel = aiModelOptions.find(m => m.value === mappedModel)
      const modelToSet =
        validModel && allowed.includes(mappedModel as AIModel)
          ? (mappedModel as AIModel)
          : getDefaultAiModelForPlan(subscriptionType, isAdmin)
      setAiModel(modelToSet)
    }
  }, [settings, maxWebsiteResults, subscriptionType, isAdmin])

  // Clamp AI model to plan limits when plan or admin changes (e.g. after downgrade)
  const allowedAiModels = getAllowedAiModelsForPlan(subscriptionType, isAdmin)
  useEffect(() => {
    const allowed = getAllowedAiModelsForPlan(subscriptionType, isAdmin)
    if (allowed.length > 0 && !allowed.includes(aiModel)) {
      setAiModel(getDefaultAiModelForPlan(subscriptionType, isAdmin))
    }
  }, [subscriptionType, isAdmin, aiModel])

  // Load user profile
  useEffect(() => {
    const loadProfile = async () => {
      if (!user || profileInitializedRef.current) return
      
      try {
        setIsLoadingProfile(true)
        const profile = await getUserProfile()
        setName(profile.name || "")
        setEmail(user.email || "")
        setIsAdmin(profile.isAdmin)
        profileInitializedRef.current = true
      } catch (error: any) {
        console.error("Failed to load profile:", error)
        // If profile doesn't exist, create it
        if (error?.message?.includes("not found") || error?.message?.includes("404")) {
          try {
            // Try to create profile if it doesn't exist
            await updateUserProfile({ name: null })
            setName("")
          } catch (createError) {
            console.error("Failed to create profile:", createError)
          }
        }
        // Set email from auth user
        if (user?.email) {
          setEmail(user.email)
        }
      } finally {
        setIsLoadingProfile(false)
      }
    }
    
    loadProfile()
  }, [user])

  // Update email when user changes
  useEffect(() => {
    if (user?.email) {
      setEmail(user.email)
    }
  }, [user?.email])

  // Handle Dodo Payments success callback and payment method update
  useEffect(() => {
    const success = searchParams.get("success")
    const subscriptionId = searchParams.get("subscription_id")
    const status = searchParams.get("status")
    const reactivated = searchParams.get("reactivated")
    const onHold = searchParams.get("on_hold")
    const paymentUpdated = searchParams.get("payment_updated")

    // Handle return from Dodo portal (payment method updated) – refetch subscription; if active, show success and redirect to app
    if (paymentUpdated === "1" && !successHandledRef.current) {
      successHandledRef.current = true
      if (typeof window !== "undefined") {
        window.history.replaceState({}, "", "/settings")
        sessionStorage.removeItem("subscription_loaded")
        sessionStorage.removeItem("subscription_data")
        sessionStorage.setItem("subscription_should_reload", "true")
      }
      getSubscriptionStatus(true).then((data) => {
        const sub = data?.subscription
        if (sub?.status === "active") {
          showToast("Payment method updated. Your subscription is active – you can use the app again.", "success")
          setTimeout(() => window.location.replace("/"), 2000)
        } else {
          showToast("Payment method updated. If your subscription is now active, you can use the app again.", "success")
        }
      }).catch(() => {
        showToast("Payment method updated. Refreshing your subscription status.", "success")
      })
    }

    // Handle on_hold redirect
    if (onHold === "true") {
      showToast("Your subscription is on hold. Please update your payment method to reactivate.", "error")
      // Remove query parameter from URL
      if (typeof window !== "undefined") {
        window.history.replaceState({}, "", "/settings")
      }
    }

    // Handle payment success (subscription activation or payment method update)
    if (success === "true" && subscriptionId && !successHandledRef.current) {
      successHandledRef.current = true
      
      // Remove query parameters from URL immediately to prevent loop
      if (typeof window !== "undefined") {
        window.history.replaceState({}, "", "/settings")
      }
      
      const handleSuccess = async () => {
        try {
          // The success callback endpoint already handled everything when Dodo Payments redirected
          // We just need to refresh the subscription data, not call the API again
          console.log("[SETTINGS] Payment success detected, refreshing subscription data")
          
          // Clear subscription cache to force reload
          if (typeof window !== "undefined") {
            sessionStorage.removeItem("subscription_loaded")
            sessionStorage.removeItem("subscription_data")
            sessionStorage.setItem("subscription_should_reload", "true")
          }
          
          // Key events for PostHog: Started trial vs Subscribed (paid)
          try {
            const subData = await getSubscriptionStatus(true)
            const sub = subData?.subscription
            if (sub?.isTrialActive) {
              posthog.capture("Started trial", { plan: sub.planName, interval: sub.billingInterval })
            } else if (sub?.type && sub.type !== "trial" && sub.status === "active") {
              posthog.capture("Subscribed", { plan: sub.planName, interval: sub.billingInterval })
            }
          } catch (_) {
            // Non-blocking: analytics only
          }
          
          // Only show "reactivated" when they had expired/cancelled and came back (success route sets reactivated=1)
          if (status === "active" && reactivated === "1") {
            showToast("Payment method updated successfully! Your subscription has been reactivated.", "success")
          } else {
            showToast("Subscription activated successfully!", "success")
          }
          
          // The subscription card will automatically reload when it detects shouldReload flag
          // No need to call the API again - it already processed the redirect
        } catch (error: any) {
          console.error("Error handling success callback:", error)
          showToast("Failed to process subscription activation", "error")
          successHandledRef.current = false // Allow retry on error
        }
      }

      handleSuccess()
    }
  }, [searchParams])

  const handleSaveSearchPreferences = async () => {
    setIsSavingSearch(true)
    try {
      // Enforce plan-based max results
      let cappedMaxResults = defaultMaxResults
      if (!isAdmin) {
        if (subscriptionType === "starter" || subscriptionType === "early_adopter") {
          cappedMaxResults = Math.min(10, Math.max(1, defaultMaxResults)) // Starter / Early Adopter: 1-10
        } else if (maxWebsiteResults) {
          // Growth/Business: cap at max (15)
          cappedMaxResults = Math.min(maxWebsiteResults, Math.max(1, defaultMaxResults))
        }
      }
      
      await updateSettings({
        defaultMaxResults: cappedMaxResults,
        defaultPlatform: defaultPlatform !== "all" ? defaultPlatform : null,
      })
      // Update SWR cache
      mutateSettings()
      showToast("Search preferences saved successfully", "success")
    } catch (error) {
      console.error("Failed to save search preferences:", error)
      showToast("Failed to save search preferences. Please try again.", "error")
    } finally {
      setIsSavingSearch(false)
    }
  }

  const handleSaveAIPreferences = async () => {
    setIsSavingAI(true)
    try {
      await updateSettings({
        aiTone,
        aiFocusArea: focusArea,
        aiServiceExpertise: aiServiceExpertise.trim() || null,
        aiModel,
      })
      // Update SWR cache
      mutateSettings()
      showToast("AI preferences saved successfully", "success")
    } catch (error) {
      console.error("Failed to save AI preferences:", error)
      showToast("Failed to save AI preferences. Please try again.", "error")
    } finally {
      setIsSavingAI(false)
    }
  }

  const handleSaveProfile = async () => {
    setIsSavingProfile(true)
    try {
      await updateUserProfile({ name: name.trim() || null })
      showToast("Profile updated successfully", "success")
    } catch (error: any) {
      console.error("Failed to save profile:", error)
      showToast(error.message || "Failed to save profile. Please try again.", "error")
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handleChangeEmail = async () => {
    if (!newEmail || newEmail === email) {
      showToast("Please enter a different email address", "error")
      return
    }

    setIsChangingEmail(true)
    try {
      const result = await changeEmail(newEmail)
      showToast(result.message || "Confirmation email sent. Please check your new email.", "success")
      setNewEmail("")
    } catch (error: any) {
      console.error("Failed to change email:", error)
      showToast(error.message || "Failed to change email. Please try again.", "error")
    } finally {
      setIsChangingEmail(false)
    }
  }

  // Subscription Card Component - loads ONCE per page load; on remount (e.g. alt-tab) restore from module cache
  function SubscriptionCard() {
    const router = useRouter()
    const [subscriptionData, setSubscriptionData] = useState<any>(subscriptionDataCache)
    const [isLoading, setIsLoading] = useState(!subscriptionDataCache)
    const [manageDialogOpen, setManageDialogOpen] = useState(false)
    const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
    const [isManaging, setIsManaging] = useState(false)
    const [subscriptionDetails, setSubscriptionDetails] = useState<any>(null)
    const [cancelImmediately, setCancelImmediately] = useState(false)

    // Load subscription ONCE per full page load. If we already loaded (module-level), restore from cache and skip fetch.
    useEffect(() => {
      if (subscriptionLoadedOnce && subscriptionDataCache) {
        setSubscriptionData(subscriptionDataCache)
        setIsLoading(false)
        return
      }
      if (subscriptionLoadedOnce) {
        return
      }
      subscriptionLoadedOnce = true

      const loadSubscription = async () => {
        const shouldReload = typeof window !== "undefined" && 
          sessionStorage.getItem("subscription_should_reload") === "true"
        
        const urlParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null
        const planChanged = urlParams?.get("plan_changed") === "true"
        const success = urlParams?.get("success") === "true"
        const upgradeSuccess = urlParams?.get("upgrade") === "success"
        const forceReloadThisSession = shouldReload || planChanged || success || upgradeSuccess

        if (shouldReload) {
          sessionStorage.removeItem("subscription_should_reload")
          sessionStorage.removeItem("subscription_data")
          sessionStorage.removeItem("subscription_loaded")
        }
        if (forceReloadThisSession) {
          subscriptionDataCache = null
        }
        subscriptionLoadedOnce = true

        try {
          if (!subscriptionDataCache) setIsLoading(true)
          const data = await getSubscriptionStatus(true)
          subscriptionDataCache = data
          setSubscriptionData(data)
          if (typeof window !== "undefined") {
            sessionStorage.setItem("subscription_loaded", "true")
            sessionStorage.setItem("subscription_data", JSON.stringify(data))
          }
        } catch (error: any) {
          console.error("Failed to load subscription:", error)
          showToast("Failed to load subscription information", "error")
          subscriptionLoadedOnce = false
        } finally {
          setIsLoading(false)
        }
      }
      
      loadSubscription()
    }, [])

    // Refetch subscription when user returns to the tab so usage (e.g. after a scan) is up to date
    useEffect(() => {
      const refetch = async () => {
        if (document.visibilityState !== "visible") return
        try {
          const data = await getSubscriptionStatus(true)
          subscriptionDataCache = data
          setSubscriptionData(data)
          if (typeof window !== "undefined") {
            sessionStorage.setItem("subscription_data", JSON.stringify(data))
          }
        } catch {
          // ignore
        }
      }
      document.addEventListener("visibilitychange", refetch)
      window.addEventListener("focus", refetch)
      return () => {
        document.removeEventListener("visibilitychange", refetch)
        window.removeEventListener("focus", refetch)
      }
    }, [])

    // Debug: Log subscription data when it changes
    useEffect(() => {
      if (subscriptionData?.subscription?.pendingPlanChange) {
        console.log("[FRONTEND] Subscription data with pendingPlanChange:", subscriptionData.subscription.pendingPlanChange)
      }
    }, [subscriptionData])


    const handleUpgrade = () => {
      router.push("/pricing")
    }

    const handleManageSubscription = async () => {
      setIsManaging(true)
      try {
        const response = await fetch("/api/dodo-payments/manage")
        if (response.ok) {
          const data = await response.json()
          
          // If we got a portal URL, open it in a new tab
          if (data.portalUrl) {
            window.open(data.portalUrl, "_blank", "noopener,noreferrer")
            showToast("Opening customer portal...", "info")
          } else if (data.subscription) {
            // Fallback: show dialog with subscription details
            setSubscriptionDetails(data.subscription)
            setManageDialogOpen(true)
          }
        } else {
          const error = await response.json()
          showToast(error.error || "Failed to load subscription details", "error")
        }
      } catch (error: any) {
        console.error("Error loading subscription:", error)
        showToast("Failed to load subscription details", "error")
      } finally {
        setIsManaging(false)
      }
    }

    const handleCancelSubscription = async () => {
      setIsManaging(true)
      try {
        const response = await fetch("/api/dodo-payments/manage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "cancel",
            cancelImmediately,
          }),
        })

        if (response.ok) {
          const data = await response.json()
          showToast(data.message || "Subscription cancelled successfully", "success")
          setCancelDialogOpen(false)
          setManageDialogOpen(false)
          // Clear cache and reload subscription data
          if (typeof window !== "undefined") {
            sessionStorage.removeItem("subscription_loaded")
            sessionStorage.removeItem("subscription_data")
            sessionStorage.setItem("subscription_should_reload", "true")
          }
          const shouldReload = true
          const refreshedData = await getSubscriptionStatus(shouldReload)
          subscriptionDataCache = refreshedData
          setSubscriptionData(refreshedData)
          if (typeof window !== "undefined") {
            sessionStorage.setItem("subscription_data", JSON.stringify(refreshedData))
          }
        } else {
          const error = await response.json()
          showToast(error.error || "Failed to cancel subscription", "error")
        }
      } catch (error: any) {
        console.error("Error cancelling subscription:", error)
        showToast("Failed to cancel subscription", "error")
      } finally {
        setIsManaging(false)
      }
    }


    if (isLoading) {
      return (
        <Card>
          <CardHeader>
            <CardTitle>Subscription & Limits</CardTitle>
            <CardDescription>Your current plan and usage</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-muted-foreground">Loading...</div>
          </CardContent>
        </Card>
      )
    }

    if (!subscriptionData) {
      return (
        <Card>
          <CardHeader>
            <CardTitle>Subscription & Limits</CardTitle>
            <CardDescription>Your current plan and usage</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-muted-foreground">Failed to load subscription data</div>
          </CardContent>
        </Card>
      )
    }

    const { subscription, limits, usage } = subscriptionData
    const isUnlimited = (limit: number | "unlimited" | typeof Infinity | null | undefined) => 
      limit === null || limit === undefined || limit === "unlimited" || limit === Infinity

    const getUsagePercentage = (used: number, limit: number | "unlimited" | typeof Infinity | null | undefined) => {
      if (isUnlimited(limit)) return 0
      if (limit === null || limit === undefined || typeof limit !== "number") return 0
      return Math.min(100, (used / limit) * 100)
    }

    const formatLimit = (limit: number | "unlimited" | typeof Infinity | null | undefined) => {
      if (limit === null || limit === undefined) return "Unlimited"
      if (isUnlimited(limit)) return "Unlimited"
      return limit.toString()
    }

    const getPlanBadgeColor = (type: string) => {
      switch (type) {
        case "trial": return "bg-yellow-500"
        case "early_adopter": return "bg-teal-500/10 text-teal-500 border border-teal-500/20"
        case "starter": return "bg-blue-500"
        case "growth": return "bg-green-500"
        case "business": return "bg-purple-500"
        default: return "bg-gray-500"
      }
    }
    const getPlanBadgeLabel = (type: string, planName: string | null) => {
      if (planName) return planName
      return type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
    }

    return (
      <Card>
        <CardHeader>
          <CardTitle>Subscription & Limits</CardTitle>
          <CardDescription>Your current plan and usage</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">
                {subscription.planName ?? subscription.type ?? "—"}
              </p>
              {subscription.status === "expired" || subscription.status === "cancelled" ? null : subscription.status === "scheduled_for_cancellation" && (subscription as { cancellationScheduledAt?: string | null }).cancellationScheduledAt ? (
                <p className="text-sm text-muted-foreground">
                  Cancels on {new Date((subscription as { cancellationScheduledAt: string }).cancellationScheduledAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
                </p>
              ) : subscription.planName === "Starter (Trial)" && subscription.trialEndDate ? (
                <p className="text-sm text-muted-foreground">
                  Trial ends {new Date(subscription.trialEndDate).toLocaleDateString("en-US", { month: "numeric", day: "numeric", year: "numeric" })}
                </p>
              ) : (
                <>
                  {subscription.billingInterval && (
                    <p className="text-sm text-muted-foreground">Billed {subscription.billingInterval}</p>
                  )}
                  {subscription.nextBillingDate && (
                    <p className="text-sm text-muted-foreground">
                      {(() => {
                        const nextBilling = new Date(subscription.nextBillingDate)
                        const now = new Date()
                        const daysUntil = Math.ceil((nextBilling.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
                        if (daysUntil > 0) {
                          return `Renews in ${daysUntil} ${daysUntil === 1 ? "day" : "days"} (${nextBilling.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })})`
                        }
                        return `Renews on ${nextBilling.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`
                      })()}
                    </p>
                  )}
                </>
              )}
              {subscription.pendingPlanChange && (
                <div className={`mt-2 p-2 rounded-md border ${
                  subscription.pendingPlanChange.isUpgrade 
                    ? "bg-green-500/10 border-green-500/20" 
                    : subscription.pendingPlanChange.isDowngrade
                    ? "bg-orange-500/10 border-orange-500/20"
                    : "bg-blue-500/10 border-blue-500/20"
                }`}>
                  <p className={`text-xs ${
                    subscription.pendingPlanChange.isUpgrade 
                      ? "text-green-400" 
                      : subscription.pendingPlanChange.isDowngrade
                      ? "text-orange-400"
                      : "text-blue-400"
                  }`}>
                    {subscription.pendingPlanChange.isUpgrade ? (
                      <>
                        Will upgrade to <span className="font-semibold">{subscription.pendingPlanChange.newPlanName}</span>
                        {" "}on{" "}
                        <span className="font-semibold">
                          {new Date(subscription.pendingPlanChange.effectiveDate).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                        </span>
                      </>
                    ) : subscription.pendingPlanChange.isDowngrade ? (
                      <>
                        Will downgrade to <span className="font-semibold">{subscription.pendingPlanChange.newPlanName}</span> on{" "}
                        <span className="font-semibold">
                          {new Date(subscription.pendingPlanChange.effectiveDate).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                        </span>
                      </>
                    ) : (
                      <>
                        Plan change to <span className="font-semibold">{subscription.pendingPlanChange.newPlanName}</span> will take effect on{" "}
                        <span className="font-semibold">
                          {new Date(subscription.pendingPlanChange.effectiveDate).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                        </span>
                      </>
                    )}
                  </p>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              {subscription.isAdmin ? (
                <Badge className="bg-purple-600">
                  Admin
                </Badge>
              ) : subscription.status === "expired" || subscription.status === "cancelled" ? (
                <Badge className="bg-red-500">
                  Expired
                </Badge>
              ) : subscription.status === "on_hold" ? (
                <Badge className="bg-orange-500">
                  On Hold
                </Badge>
              ) : subscription.planName === "Starter (Trial)" ? (
                <Badge className="bg-blue-500">
                  starter-trial
                </Badge>
              ) : subscription.type ? (
                <Badge className={getPlanBadgeColor(subscription.type)}>
                  {getPlanBadgeLabel(subscription.type, subscription.planName ?? null)}
                </Badge>
              ) : (
                <Badge className="bg-gray-500">
                  No Plan
                </Badge>
              )}
            </div>
          </div>
          <Separator />

          {subscription.status === "on_hold" && (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-orange-500">Subscription On Hold</p>
                    <p className="text-xs text-muted-foreground">
                      Your subscription is on hold. Please update your payment method to reactivate.
                    </p>
                  </div>
                  <Badge className="bg-orange-500">
                    On Hold
                  </Badge>
                </div>
                <Button
                  variant="default"
                  className="w-full"
                  onClick={handleManageSubscription}
                  disabled={isManaging}
                >
                  <ExternalLink className="mr-2 h-4 w-4" />
                  {isManaging ? "Loading..." : "Update Payment Method"}
                </Button>
              </div>
              <Separator />
            </>
          )}

          <div className="space-y-4">
            {/* Website Scans */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Website Scans</span>
                <span className="font-medium">
                  {usage.websiteScans} / {formatLimit(limits.websiteScansPerMonth)}
                </span>
              </div>
              {!isUnlimited(limits.websiteScansPerMonth) && (
                <Progress value={getUsagePercentage(usage.websiteScans, limits.websiteScansPerMonth)} />
              )}
            </div>

            {/* Website Leads */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Website Leads</span>
                <span className="font-medium">
                  {usage.websiteLeads} / {formatLimit(limits.websiteMaxLeadsPerMonth)}
                </span>
              </div>
              {!isUnlimited(limits.websiteMaxLeadsPerMonth) && (
                <Progress value={getUsagePercentage(usage.websiteLeads, limits.websiteMaxLeadsPerMonth)} />
              )}
            </div>

            {/* Client Scans */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Client Scans</span>
                <span className="font-medium">
                  {usage.clientScans} / {formatLimit(limits.clientScansPerMonth)}
                </span>
              </div>
              {!isUnlimited(limits.clientScansPerMonth) && (
                <Progress value={getUsagePercentage(usage.clientScans, limits.clientScansPerMonth)} />
              )}
            </div>

            {/* Client Leads */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Client Leads</span>
                <span className="font-medium">
                  {usage.clientLeads} / {formatLimit(limits.clientMaxLeadsPerMonth)}
                </span>
              </div>
              {!isUnlimited(limits.clientMaxLeadsPerMonth) && (
                <Progress value={getUsagePercentage(usage.clientLeads, limits.clientMaxLeadsPerMonth)} />
              )}
            </div>

            {/* AI Insights */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>AI Insights</span>
                <span className="font-medium">
                  {usage.aiInsights} / {formatLimit(limits.aiInsightsPerMonth)}
                </span>
              </div>
              {!isUnlimited(limits.aiInsightsPerMonth) && (
                <Progress value={getUsagePercentage(usage.aiInsights, limits.aiInsightsPerMonth)} />
              )}
            </div>
          </div>

          <Separator />

          <div className="flex flex-col gap-2">
            {(subscription.status === "active" || subscription.status === "scheduled_for_cancellation") && (
              <Button
                variant="outline"
                className="w-full"
                onClick={handleManageSubscription}
                disabled={isManaging}
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                {isManaging ? "Loading..." : "Manage Subscription"}
              </Button>
            )}
            <Button
              variant="default"
              className="w-full"
              onClick={handleUpgrade}
            >
              {subscription.status !== "active" ? "Upgrade Plan" : subscription.planName === "Starter (Trial)" ? "Upgrade Plan" : "Change Plan"}
            </Button>
          </div>

          {usage.resetDate && subscription.planName !== "Starter (Trial)" && (
            <p className="text-xs text-center text-muted-foreground">
              Usage resets on {new Date(usage.resetDate).toLocaleDateString("en-GB", { day: "numeric", month: "numeric", year: "numeric" })}
            </p>
          )}
        </CardContent>

        {/* Manage Subscription Dialog */}
        <Dialog open={manageDialogOpen} onOpenChange={setManageDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Manage Subscription</DialogTitle>
              <DialogDescription>
                View and manage your subscription details
              </DialogDescription>
            </DialogHeader>
            {isManaging && !subscriptionDetails ? (
              <div className="py-4 text-center text-sm text-muted-foreground">
                Loading subscription details...
              </div>
            ) : subscriptionDetails ? (
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Status:</span>
                    <Badge
                      className={
                        subscriptionDetails.status === "active"
                          ? "bg-green-500"
                          : subscriptionDetails.status === "cancelled"
                          ? "bg-red-500"
                          : "bg-gray-500"
                      }
                    >
                      {subscriptionDetails.status}
                    </Badge>
                  </div>
                  {subscriptionDetails.next_billing_date && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Next Billing Date:</span>
                      <span>
                        {new Date(subscriptionDetails.next_billing_date).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                  {subscriptionDetails.cancel_at_next_billing_date && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Cancellation:</span>
                      <span className="text-orange-500">Will cancel at period end</span>
                    </div>
                  )}
                  {subscriptionDetails.cancelled_at && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Cancelled At:</span>
                      <span>{new Date(subscriptionDetails.cancelled_at).toLocaleDateString()}</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-4 text-center text-sm text-muted-foreground">
                No subscription details available
              </div>
            )}
            <DialogFooter>
              {subscriptionDetails?.status === "active" && !subscriptionDetails?.cancel_at_next_billing_date && (
                <Button
                  variant="destructive"
                  onClick={() => {
                    setManageDialogOpen(false)
                    setCancelDialogOpen(true)
                  }}
                >
                  Cancel Subscription
                </Button>
              )}
              <Button variant="outline" onClick={() => setManageDialogOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel Subscription</AlertDialogTitle>
              <AlertDialogDescription>
                How would you like to cancel your subscription?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="radio"
                    name="cancelType"
                    checked={!cancelImmediately}
                    onChange={() => setCancelImmediately(false)}
                    className="h-4 w-4"
                  />
                  <div>
                    <div className="font-medium">Cancel at end of billing period</div>
                    <div className="text-sm text-muted-foreground">
                      Your subscription will remain active until {subscriptionDetails?.next_billing_date ? new Date(subscriptionDetails.next_billing_date).toLocaleDateString() : "the end of the current period"}. You'll continue to have access until then.
                    </div>
                  </div>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="radio"
                    name="cancelType"
                    checked={cancelImmediately}
                    onChange={() => setCancelImmediately(true)}
                    className="h-4 w-4"
                  />
                  <div>
                    <div className="font-medium">Cancel immediately</div>
                    <div className="text-sm text-muted-foreground">
                      Your subscription will be cancelled immediately and access will be revoked.
                    </div>
                  </div>
                </label>
              </div>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep Subscription</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleCancelSubscription}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={isManaging}
              >
                {isManaging ? "Cancelling..." : "Confirm Cancellation"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Card>
    )
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Manage your account and preferences</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Account Details</CardTitle>
                <CardDescription>Your account information</CardDescription>
              </div>
              {isAdmin && (
                <Badge variant="default" className="bg-purple-600">Admin</Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input 
                id="name" 
                placeholder="Your name" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isLoadingProfile || isSavingProfile}
                className="w-full" 
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Current Email</Label>
              <Input 
                id="email" 
                type="email" 
                value={email}
                disabled
                className="w-full bg-muted" 
              />
              <p className="text-xs text-muted-foreground">
                Email cannot be changed directly. Use the form below to request an email change.
              </p>
            </div>
            <Separator />
            <div className="space-y-2">
              <Label htmlFor="new-email">Change Email</Label>
              <div className="flex gap-2">
                <Input 
                  id="new-email" 
                  type="email" 
                  placeholder="new@email.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  disabled={isChangingEmail}
                  className="flex-1" 
                />
                <Button 
                  onClick={handleChangeEmail}
                  disabled={isChangingEmail || !newEmail || newEmail === email}
                  variant="outline"
                  className="h-9"
                >
                  {isChangingEmail ? "Sending..." : "Change"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                A confirmation email will be sent to your new email address.
              </p>
            </div>
            <Button 
              className="w-full" 
              onClick={handleSaveProfile}
              disabled={isSavingProfile || isLoadingProfile}
            >
              {isSavingProfile ? "Saving..." : "Save Changes"}
            </Button>
          </CardContent>
        </Card>

        <SubscriptionCard />

        <Card>
          <CardHeader>
            <CardTitle>Search Preferences</CardTitle>
            <CardDescription>Default search settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="default-results">Default Max Results</Label>
              <Input
                id="default-results"
                type="number"
                min="1"
                max={isAdmin ? undefined : (maxWebsiteResults || 20)}
                value={defaultMaxResults}
                onChange={(e) => {
                  const value = Number(e.target.value)
                  if (isAdmin) {
                    // Admin: no limit
                    setDefaultMaxResults(Math.max(1, value))
                  } else if (subscriptionType === "starter") {
                    // Starter: max 10
                    setDefaultMaxResults(Math.min(10, Math.max(1, value)))
                  } else {
                    // Growth/Business: 1-15
                    const maxAllowed = maxWebsiteResults || 15
                    setDefaultMaxResults(Math.min(maxAllowed, Math.max(1, value)))
                  }
                }}
                className="w-full"
                disabled={!isAdmin && !maxWebsiteResults}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="default-platform">Default Platform Filter</Label>
              <SearchableSelect
                id="default-platform"
                options={platformOptions}
                value={defaultPlatform}
                onValueChange={setDefaultPlatform}
                placeholder="Any"
                searchPlaceholder="Search platforms..."
                emptyMessage="No platform found."
                className="w-full"
              />
            </div>
            <Button 
              className="w-full" 
              onClick={handleSaveSearchPreferences}
              disabled={isSavingSearch || isLoading}
            >
              {isSavingSearch ? "Saving..." : "Save Preferences"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>AI Insights Preferences</CardTitle>
            <CardDescription>Customize AI-generated insights</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ai-tone">Tone</Label>
              <Select value={aiTone} onValueChange={setAiTone}>
                <SelectTrigger id="ai-tone" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="professional">Professional</SelectItem>
                  <SelectItem value="friendly">Friendly</SelectItem>
                  <SelectItem value="casual">Casual</SelectItem>
                  <SelectItem value="formal">Formal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ai-focus">Focus Area</Label>
              <SearchableSelect
                id="ai-focus"
                options={focusAreaOptions}
                value={focusArea}
                onValueChange={setFocusArea}
                placeholder="All Areas"
                searchPlaceholder="Search focus areas..."
                emptyMessage="No focus area found."
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ai-expertise">
                Service Expertise
                <TooltipProvider delayDuration={0}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="inline-flex ml-1">
                        <Info className="h-3.5 w-3.5 text-primary cursor-help" />
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="max-w-xs">
                      <p>Enter any platform, tool, or service you specialize in (e.g., "Webflow", "Framer", "Shopify", "n8n", "design", "automation"). You can enter anything - the AI will tailor insights to focus on what you can offer in that area. Leave empty for general web services insights.</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </Label>
              <Input
                id="ai-expertise"
                placeholder="e.g., Webflow developer, Web designer, Automation specialist..."
                value={aiServiceExpertise}
                onChange={(e) => setAiServiceExpertise(e.target.value)}
                className="w-full"
              />
              <p className="text-xs text-muted-foreground">
                Enter any expertise - platform, tool, or service. Leave empty for general web services insights.
              </p>
            </div>
            <Separator />
            <div className="space-y-2">
              <Label htmlFor="ai-model">AI Model</Label>
              <p className="text-xs text-muted-foreground">
                Available models depend on your plan. Upgrade for more options.
              </p>
              <TooltipProvider delayDuration={0}>
                <Select
                  value={allowedAiModels.includes(aiModel) ? aiModel : allowedAiModels[0]}
                  onValueChange={(value) => setAiModel(value as AIModel)}
                >
                  <SelectTrigger id="ai-model" className="w-full">
                    <SelectValue placeholder="Select a model">
                      {getModelLabel(allowedAiModels.includes(aiModel) ? aiModel : allowedAiModels[0])}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {aiModelOptions.filter((model) => allowedAiModels.includes(model.value)).map((model) => (
                      <SelectItem key={model.value} value={model.value}>
                        <div className="flex items-center gap-2">
                          <span>{model.label}</span>
                          {model.badge && (
                            <Badge variant="secondary" className="text-xs">
                              {model.badge}
                            </Badge>
                          )}
                          {model.description && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex">
                                  <Info className="h-3.5 w-3.5 text-primary cursor-help" />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent side="right" className="max-w-xs">
                                <p>{model.description}</p>
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </TooltipProvider>
            </div>
            <Button 
              className="w-full" 
              onClick={handleSaveAIPreferences}
              disabled={isSavingAI || isLoading}
            >
              {isSavingAI ? "Saving..." : "Save Preferences"}
            </Button>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Data Export</CardTitle>
            <CardDescription>Export your data</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Export All Data</p>
                <p className="text-sm text-muted-foreground">
                  Download all your leads, searches, and outreach data
                </p>
              </div>
              <Button variant="outline" disabled>
                Export (Coming Soon)
              </Button>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Export Leads Only</p>
                <p className="text-sm text-muted-foreground">
                  Download your saved leads as CSV
                </p>
              </div>
              <Button variant="outline" disabled>
                Export (Coming Soon)
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="p-8 animate-pulse bg-muted/30 rounded-lg min-h-[400px]" />}>
      <SettingsContent />
    </Suspense>
  )
}
