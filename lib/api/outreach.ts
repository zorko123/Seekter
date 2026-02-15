import type { OutreachEvent } from "@/lib/seekter/types"

const API_BASE = "/api"

export async function fetchOutreachEvents() {
  const response = await fetch(`${API_BASE}/outreach`)
  if (!response.ok) throw new Error("Failed to fetch outreach events")
  const data = await response.json()
  return data.events
}

export async function createOutreachEvent(
  event: Omit<OutreachEvent, "id">
): Promise<OutreachEvent> {
  const response = await fetch(`${API_BASE}/outreach`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(event),
  })
  if (!response.ok) throw new Error("Failed to create outreach event")
  const data = await response.json()
  return data.event
}

export async function updateOutreachEvent(
  id: string,
  updates: Partial<OutreachEvent>
): Promise<OutreachEvent> {
  const response = await fetch(`${API_BASE}/outreach/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(errorData.error || "Failed to update outreach event")
  }
  const data = await response.json()
  return data.event
}

export async function deleteOutreachEvent(id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/outreach/${id}`, {
    method: "DELETE",
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(errorData.error || "Failed to delete outreach event")
  }
}

export async function bulkDeleteOutreachEvents(eventIds: string[]): Promise<void> {
  const response = await fetch(`${API_BASE}/outreach/bulk-delete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ eventIds }),
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(errorData.error || "Failed to delete outreach events")
  }
}
