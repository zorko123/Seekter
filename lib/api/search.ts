import type { SearchCriteria, WebsiteLead, NoWebsiteLead } from "@/lib/seekter/types"

const API_BASE = "/api"

export async function searchWebsites(criteria: SearchCriteria): Promise<WebsiteLead[]> {
  const response = await fetch(`${API_BASE}/search/websites`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(criteria),
  })
  if (!response.ok) throw new Error("Failed to search websites")
  const data = await response.json()
  return data.results
}

export async function searchClients(criteria: SearchCriteria): Promise<NoWebsiteLead[]> {
  const response = await fetch(`${API_BASE}/search/clients`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(criteria),
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const errorMessage = errorData.error || `Failed to search clients (${response.status})`
    throw new Error(errorMessage)
  }
  const data = await response.json()
  return data.results
}

export async function fetchSearchHistory() {
  const response = await fetch(`${API_BASE}/search-history`)
  if (!response.ok) throw new Error("Failed to fetch search history")
  const data = await response.json()
  return data.history
}

