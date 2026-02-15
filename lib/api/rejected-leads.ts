import type { RejectedLead } from "@/lib/services/website-search"

export interface RejectedLeadWithDetails extends RejectedLead {
  notes?: string
  tags?: string[]
  searchNiche?: string
  searchCity?: string
  userId?: string
  userName?: string
  userEmail?: string
}

export async function fetchRejectedLeads(
  stage?: string
): Promise<RejectedLeadWithDetails[]> {
  const params = new URLSearchParams()
  if (stage && stage !== "all") {
    params.set("stage", stage)
  }
  
  const url = `/api/rejected-leads${params.toString() ? `?${params.toString()}` : ""}`
  const response = await fetch(url)
  
  if (!response.ok) {
    throw new Error("Failed to fetch rejected leads")
  }
  
  return response.json()
}

export async function saveRejectedLeads(
  leads: Omit<RejectedLead, "id" | "createdAt">[]
): Promise<{ success: boolean; count: number }> {
  const response = await fetch("/api/rejected-leads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(leads),
  })
  
  if (!response.ok) {
    throw new Error("Failed to save rejected leads")
  }
  
  return response.json()
}

export async function updateRejectedLead(
  id: string,
  updates: { notes?: string; tags?: string[] }
): Promise<void> {
  const response = await fetch("/api/rejected-leads", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, ...updates }),
  })
  
  if (!response.ok) {
    throw new Error("Failed to update rejected lead")
  }
}

export async function bulkUpdateRejectedLeads(
  ids: string[],
  updates: { notes?: string; tags?: string[] }
): Promise<void> {
  const response = await fetch("/api/rejected-leads", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids, ...updates }),
  })
  
  if (!response.ok) {
    throw new Error("Failed to update rejected leads")
  }
}

export async function deleteRejectedLead(id: string): Promise<void> {
  const response = await fetch(`/api/rejected-leads?id=${id}`, {
    method: "DELETE",
  })
  
  if (!response.ok) {
    throw new Error("Failed to delete rejected lead")
  }
}

export async function bulkDeleteRejectedLeads(ids: string[]): Promise<void> {
  const response = await fetch(`/api/rejected-leads?ids=${ids.join(",")}`, {
    method: "DELETE",
  })
  
  if (!response.ok) {
    throw new Error("Failed to delete rejected leads")
  }
}

export async function clearRejectedLeads(): Promise<void> {
  const response = await fetch("/api/rejected-leads", {
    method: "DELETE",
  })
  
  if (!response.ok) {
    throw new Error("Failed to clear rejected leads")
  }
}

// Stats types
export interface RejectedLeadsStats {
  total: number
  duplicate: number
  byStage: {
    url_filter: number
    html_filter: number
    contact_filter: number
    ai_filter: number
    score_filter: number
    duplicate: number
  }
}

export function calculateRejectedLeadsStats(leads: RejectedLeadWithDetails[]): RejectedLeadsStats {
  const stats: RejectedLeadsStats = {
    total: leads.length,
    duplicate: 0,
    byStage: {
      url_filter: 0,
      html_filter: 0,
      contact_filter: 0,
      ai_filter: 0,
      score_filter: 0,
      duplicate: 0,
    },
  }
  
  for (const lead of leads) {
    if ((lead.rejectionStage as string) === "duplicate") {
      stats.duplicate++
    }
    if (lead.rejectionStage in stats.byStage) {
      stats.byStage[lead.rejectionStage as keyof typeof stats.byStage]++
    }
  }
  
  return stats
}
