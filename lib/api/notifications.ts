const API_BASE = "/api"

export interface Notification {
  id: string
  ticketId: string | null
  type: "ticket" | "system" | "user" | "monetization" | "lead" | "ai_insight" | "follow_up" | "plan_change"
  title: string
  description: string
  read: boolean
  createdAt: string
}

const fetchOpts = { credentials: "include" as RequestCredentials }

export async function getNotifications() {
  const response = await fetch(`${API_BASE}/notifications`, fetchOpts)

  if (!response.ok) {
    throw new Error("Failed to fetch notifications")
  }

  return response.json()
}

/** For backend dashboard only: system, ticket, user. Excludes lead/ai_insight/follow_up (per-user). */
export async function getAdminNotifications() {
  const response = await fetch(`${API_BASE}/admin/notifications`, fetchOpts)

  if (!response.ok) {
    throw new Error("Failed to fetch admin notifications")
  }

  return response.json()
}

export async function markNotificationAsRead(notificationId: string) {
  const response = await fetch(`${API_BASE}/notifications/${notificationId}/read`, {
    method: "PATCH",
    ...fetchOpts,
  })

  if (!response.ok) {
    throw new Error("Failed to mark notification as read")
  }

  return response.json()
}

export async function markAllNotificationsAsRead() {
  const response = await fetch(`${API_BASE}/notifications/read-all`, {
    method: "PATCH",
    ...fetchOpts,
  })

  if (!response.ok) {
    throw new Error("Failed to mark all notifications as read")
  }

  return response.json()
}

/** Mark all admin-visible notifications (ticket, user, plan_change) as read. Use in backend bell and Notifications tab. */
export async function markAllAdminNotificationsAsRead() {
  const response = await fetch(`${API_BASE}/admin/notifications/read-all`, {
    method: "PATCH",
    ...fetchOpts,
  })

  if (!response.ok) {
    throw new Error("Failed to mark admin notifications as read")
  }

  return response.json()
}

export async function createNotification(data: {
  type: "lead" | "ai_insight"
  title: string
  description: string
}) {
  const response = await fetch(`${API_BASE}/notifications`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    ...fetchOpts,
  })

  if (!response.ok) {
    throw new Error("Failed to create notification")
  }

  return response.json()
}
