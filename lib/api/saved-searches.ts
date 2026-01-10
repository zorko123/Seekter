import type { SavedSearch, LeadSource, SearchCriteria, AutoDeleteOption } from "@/lib/seekter/types"

const API_BASE = "/api"

export async function fetchSavedSearches(source?: LeadSource): Promise<SavedSearch[]> {
  const params = new URLSearchParams()
  if (source) params.append("source", source)

  const response = await fetch(`${API_BASE}/saved-searches?${params.toString()}`)
  if (!response.ok) throw new Error("Failed to fetch saved searches")
  const data = await response.json()
  return data.searches
}

export async function saveSearch(
  name: string,
  source: LeadSource,
  criteria: SearchCriteria,
  autoDeleteDays: AutoDeleteOption = 7
): Promise<SavedSearch> {
  const response = await fetch(`${API_BASE}/saved-searches`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, source, criteria, autoDeleteDays }),
  })
  if (!response.ok) throw new Error("Failed to save search")
  const data = await response.json()
  return data.search
}

export async function updateSavedSearchAutoDelete(
  id: string,
  autoDeleteDays: AutoDeleteOption
): Promise<SavedSearch> {
  const response = await fetch(`${API_BASE}/saved-searches/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ autoDeleteDays }),
  })
  if (!response.ok) throw new Error("Failed to update saved search")
  const data = await response.json()
  return data.search
}

export async function deleteSavedSearch(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/saved-searches/${id}`, {
    method: "DELETE",
  })
  if (!response.ok) throw new Error("Failed to delete saved search")
}
