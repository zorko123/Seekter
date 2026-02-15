import type { AiInsight, LeadSource } from "@/lib/seekter/types"

const API_BASE = "/api"

export async function fetchAiInsights(filters?: {
  source?: LeadSource
}): Promise<AiInsight[]> {
  const params = new URLSearchParams()
  if (filters?.source) params.append("source", filters.source)

  const response = await fetch(`${API_BASE}/ai-insights?${params.toString()}`)
  if (!response.ok) throw new Error("Failed to fetch AI insights")
  const data = await response.json()
  return data.insights
}

export async function generateAiInsight(leadId: string): Promise<AiInsight> {
  const response = await fetch(`${API_BASE}/ai-insights/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ leadId }),
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    if (response.status === 409) {
      const error: any = new Error("Insight already exists for this lead")
      error.code = "INSIGHT_EXISTS"
      error.existingId = errorData.existingId
      throw error
    }
    const err: any = new Error(errorData.error || "Failed to generate AI insight")
    if (errorData.upgradeRequired) err.upgradeRequired = true
    throw err
  }
  const data = await response.json()
  return data.insight
}

export async function bulkGenerateAiInsights(leadIds: string[]): Promise<{ insights: AiInsight[]; count: number }> {
  const response = await fetch(`${API_BASE}/ai-insights/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ leadIds }),
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const err: any = new Error(errorData.error || "Failed to generate AI insights")
    if (errorData.upgradeRequired) err.upgradeRequired = true
    throw err
  }
  const data = await response.json()
  return { insights: data.insights, count: data.count }
}

export async function deleteAiInsight(insightId: string): Promise<void> {
  const response = await fetch(`${API_BASE}/ai-insights/${insightId}`, {
    method: "DELETE",
  })
  if (!response.ok) throw new Error("Failed to delete AI insight")
}

