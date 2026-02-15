const API_BASE = "/api"

export interface CreateTicketData {
  type: "general" | "help" | "bug"
  subject: string
  description: string
}

export interface Ticket {
  id: string
  userId: string
  type: "general" | "help" | "bug"
  subject: string
  description: string
  status: "open" | "in_progress" | "resolved" | "closed"
  createdAt: string
  updatedAt: string
  userEmail?: string
  userName?: string
}

export async function createTicket(data: CreateTicketData) {
  const response = await fetch(`${API_BASE}/tickets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || "Failed to create ticket")
  }

  return response.json()
}

export async function getTickets() {
  const response = await fetch(`${API_BASE}/tickets`)
  
  if (!response.ok) {
    throw new Error("Failed to fetch tickets")
  }

  return response.json()
}

export async function updateTicketStatus(ticketId: string, status: string) {
  const response = await fetch(`${API_BASE}/tickets/${ticketId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || "Failed to update ticket")
  }

  return response.json()
}
