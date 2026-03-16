import type { SearchCriteria, WebsiteLead, ClientLead } from "@/lib/seekter/types"

const API_BASE = "/api"

export type WebsiteContinuation = { criteria: SearchCriteria; start: number }
export type ClientContinuation = { criteria: SearchCriteria; pageToken: string }

export async function searchWebsites(criteria: SearchCriteria): Promise<{
  results: WebsiteLead[]
  duplicateCount?: number
  continuation: WebsiteContinuation | null
}> {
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
  return {
    results: data.results,
    duplicateCount: data.duplicateCount || 0,
    continuation: data.continuation || null,
  }
}

export async function searchClients(criteria: SearchCriteria): Promise<{
  results: ClientLead[]
  duplicateCount?: number
  continuation: ClientContinuation | null
}> {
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
  return {
    results: data.results,
    duplicateCount: data.duplicateCount || 0,
    continuation: data.continuation || null,
  }
}

/** Load more website leads (next page). Uses 1 scan; continues from previous so no duplicates. */
export async function loadMoreWebsites(continuation: WebsiteContinuation): Promise<{
  results: WebsiteLead[]
  continuation: WebsiteContinuation | null
  hasMore: boolean
}> {
  const response = await fetch(`${API_BASE}/search/websites/load-more`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(continuation),
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const err: any = new Error(errorData.error || `Load more failed (${response.status})`)
    if (errorData.upgradeRequired) err.upgradeRequired = true
    throw err
  }
  const data = await response.json()
  return {
    results: data.results,
    continuation: data.continuation || null,
    hasMore: data.hasMore === true,
  }
}

/** Load more client leads (next page). Uses 1 scan; continues from pageToken so no duplicates. */
export async function loadMoreClients(continuation: ClientContinuation): Promise<{
  results: ClientLead[]
  continuation: ClientContinuation | null
  hasMore: boolean
}> {
  const response = await fetch(`${API_BASE}/search/clients/load-more`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(continuation),
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const err: any = new Error(errorData.error || `Load more failed (${response.status})`)
    if (errorData.upgradeRequired) err.upgradeRequired = true
    throw err
  }
  const data = await response.json()
  return {
    results: data.results,
    continuation: data.continuation || null,
    hasMore: data.hasMore === true,
  }
}

export async function fetchSearchHistory() {
  const response = await fetch(`${API_BASE}/search-history`)
  if (!response.ok) throw new Error("Failed to fetch search history")
  const data = await response.json()
  return data.history
}

