import type { Lead, WebsiteLead, ClientLead } from "@/lib/seekter/types"

const API_BASE = "/api"

export async function fetchSearchResults(
  source: "find-websites" | "find-clients"
): Promise<Lead[]> {
  const response = await fetch(`${API_BASE}/search-results?source=${source}`)
  if (!response.ok) throw new Error("Failed to fetch search results")
  const data = await response.json()
  return data.results
}

export async function saveSearchResults(
  results: Omit<Lead, "id" | "createdAt" | "updatedAt">[],
  resultSource: "find-websites" | "find-clients",
  searchNiche?: string | null,
  searchCity?: string | null
): Promise<Lead[]> {
  const response = await fetch(`${API_BASE}/search-results`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ results, resultSource, searchNiche, searchCity }),
  })
  if (!response.ok) throw new Error("Failed to save search results")
  const data = await response.json()
  return data.results
}

export async function clearSearchResults(
  source: "find-websites" | "find-clients"
): Promise<void> {
  const response = await fetch(`${API_BASE}/search-results?source=${source}`, {
    method: "DELETE",
  })
  if (!response.ok) throw new Error("Failed to clear search results")
}

export async function saveResultAsLead(resultId: string): Promise<Lead> {
  const response = await fetch(`${API_BASE}/search-results/${resultId}/save`, {
    method: "POST",
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const error: any = new Error(errorData.error || "Failed to save result")
    error.code = errorData.code
    throw error
  }
  const data = await response.json()
  return data.lead
}

