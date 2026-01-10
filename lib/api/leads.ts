import type { Lead, LeadStatus } from "@/lib/seekter/types"

const API_BASE = "/api"

export async function fetchLeads(filters?: {
  source?: "website" | "no-website"
  status?: LeadStatus
  searchQuery?: string
}): Promise<Lead[]> {
  const params = new URLSearchParams()
  if (filters?.source) params.append("source", filters.source)
  if (filters?.status) params.append("status", filters.status)
  if (filters?.searchQuery) params.append("q", filters.searchQuery)

  const response = await fetch(`${API_BASE}/leads?${params.toString()}`)
  if (!response.ok) throw new Error("Failed to fetch leads")
  const data = await response.json()
  return data.leads
}

export async function fetchLeadById(id: string): Promise<Lead> {
  const response = await fetch(`${API_BASE}/leads/${id}`)
  if (!response.ok) throw new Error("Failed to fetch lead")
  const data = await response.json()
  return data.lead
}

export async function saveLead(lead: Omit<Lead, "id" | "createdAt" | "updatedAt">): Promise<Lead> {
  const response = await fetch(`${API_BASE}/leads`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(lead),
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const errorMessage = errorData.error || "Failed to save lead"
    const error: any = new Error(errorMessage)
    error.code = errorData.code
    throw error
  }
  const data = await response.json()
  return data.lead
}

export async function updateLead(
  id: string,
  updates: Partial<Lead>
): Promise<Lead> {
  const response = await fetch(`${API_BASE}/leads/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  })
  if (!response.ok) throw new Error("Failed to update lead")
  const data = await response.json()
  return data.lead
}

export async function deleteLead(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/leads/${id}`, {
    method: "DELETE",
  })
  if (!response.ok) throw new Error("Failed to delete lead")
}

export async function bulkUpdateLeads(
  leadIds: string[],
  updates: { status?: LeadStatus; tags?: string[] }
): Promise<void> {
  const response = await fetch(`${API_BASE}/leads/bulk`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ leadIds, updates }),
  })
  if (!response.ok) throw new Error("Failed to update leads")
}

export async function bulkDeleteLeads(leadIds: string[]): Promise<void> {
  const response = await fetch(`${API_BASE}/leads/bulk`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ leadIds }),
  })
  if (!response.ok) throw new Error("Failed to delete leads")
}

