const API_BASE = "/api"

export interface SubscriptionStatus {
  subscription: {
    type: "trial" | "starter" | "growth" | "business"
    status: "active" | "expired" | "cancelled" | "past_due"
    trialEndDate: string | null
    isTrialActive: boolean
    isTrialExpired: boolean
    planName: string
    billingInterval: "monthly" | "yearly" | null
    isAdmin: boolean
    nextBillingDate: string | null
    pendingPlanChange: { 
      newPlanName: string
      effectiveDate: string
      isUpgrade: boolean
      isDowngrade: boolean
    } | null
    pendingDowngradeTo: "starter" | "growth" | "business" | null
    pendingDowngradeInterval: "monthly" | "yearly" | null
    isNewUser: boolean
  }
  limits: {
    websiteScansPerMonth: number
    websiteMaxLeadsPerScan: number
    websiteMaxLeadsPerMonth: number
    websiteMaxApiCallsPerScan: number
    clientScansPerMonth: number
    clientMaxLeadsPerScan: number
    clientMaxLeadsPerMonth: number
    clientMaxApiCallsPerScan: number
    aiInsightsPerMonth: number | "unlimited"
  }
  usage: {
    websiteScans: number
    websiteLeads: number
    clientScans: number
    clientLeads: number
    aiInsights: number
    resetDate: string
  }
}

export async function getSubscriptionStatus(forceRefresh = false): Promise<SubscriptionStatus> {
  // Add cache-busting parameter if we need to force refresh
  const url = forceRefresh 
    ? `${API_BASE}/subscription/status?t=${Date.now()}`
    : `${API_BASE}/subscription/status`
  const response = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
    headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(errorData.error || "Failed to fetch subscription status")
  }
  return response.json()
}

