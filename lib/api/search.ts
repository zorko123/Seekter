import type { SearchCriteria, WebsiteLead, ClientLead } from "@/lib/seekter/types"

const API_BASE = "/api"

export async function searchWebsites(criteria: SearchCriteria): Promise<{ results: WebsiteLead[]; duplicateCount?: number }> {
  const response = await fetch(`${API_BASE}/search/websites`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(criteria),
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const errorMessage = errorData.error || `Failed to search websites (${response.status})`
    const error: any = new Error(errorMessage)
    if (errorData.isNoLeadsFound) {
      error.isNoLeadsFound = true
      error.name = "NoLeadsFoundError"
    }
    if (errorData.upgradeRequired) error.upgradeRequired = true
    throw error
  }
  const data = await response.json()
  return { results: data.results, duplicateCount: data.duplicateCount || 0 }
}

export async function searchClients(criteria: SearchCriteria): Promise<{ results: ClientLead[]; duplicateCount?: number }> {
  const response = await fetch(`${API_BASE}/search/clients`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(criteria),
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const errorMessage = errorData.error || `Failed to search clients (${response.status})`
    const error: any = new Error(errorMessage)
    if (errorData.isNoLeadsFound) {
      error.isNoLeadsFound = true
      error.name = "NoLeadsFoundError"
    }
    if (errorData.upgradeRequired) error.upgradeRequired = true
    throw error
  }
  const data = await response.json()
  return { results: data.results, duplicateCount: data.duplicateCount || 0 }
}

export async function fetchSearchHistory() {
  const response = await fetch(`${API_BASE}/search-history`)
  if (!response.ok) throw new Error("Failed to fetch search history")
  const data = await response.json()
  return data.history
}

