export type TicketType = "general" | "help" | "bug"
export type TicketStatus = "open" | "in_progress" | "resolved" | "closed"
export type NotificationType = "ticket" | "system" | "user"

export interface Ticket {
  id: string
  userId: string
  type: TicketType
  subject: string
  description: string
  status: TicketStatus
  createdAt: string
  updatedAt: string
  userEmail?: string
  userName?: string
}

export interface Notification {
  id: string
  ticketId: string | null
  type: NotificationType
  title: string
  description: string
  read: boolean
  createdAt: string
}

export const TICKET_TYPE_LABELS: Record<TicketType, string> = {
  general: "General",
  help: "Help",
  bug: "Bug Report",
}

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  open: "Open",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
}
