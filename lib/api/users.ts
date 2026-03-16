const API_BASE = "/api"

export interface User {
  id: string
  email: string
  name: string | null
  isAdmin: boolean
  createdAt: string
  lastSignInAt?: string | null
  subscription?: string // "trial", "monthly", or "yearly"
  package?: string // "starter", "growth", "business", "Scheduled for cancellation", etc.
  status?: "active" | "on_hold" | "cancelled" | "expired" | "pending" | "scheduled_for_cancellation" | "inactive" | "invited" | "suspended"
  subscriptionType?: string
  billingInterval?: string | null
  cancellationScheduledAt?: string | null
  nextBillingDate?: string | null
}

export async function getAllUsers() {
  // Add cache-busting to ensure fresh data
  const response = await fetch(`${API_BASE}/admin/users?t=${Date.now()}`, {
    cache: 'no-store',
    next: { revalidate: 0 }
  })
  
  if (!response.ok) {
    throw new Error("Failed to fetch users")
  }

  return response.json()
}

export async function inviteUser(email: string, role: string, description?: string) {
  const response = await fetch(`${API_BASE}/admin/users/invite`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, role, description }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || "Failed to invite user")
  }

  return response.json()
}

export async function addUser(data: {
  email: string
  name: string
  role: string
  password: string
}) {
  const response = await fetch(`${API_BASE}/admin/users`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || "Failed to add user")
  }

  return response.json()
}

export async function updateUserStatus(userId: string, status: string) {
  const response = await fetch(`${API_BASE}/admin/users/${userId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || "Failed to update user status")
  }

  return response.json()
}

export async function deleteUser(userId: string) {
  const response = await fetch(`${API_BASE}/admin/users/${userId}`, {
    method: "DELETE",
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || "Failed to delete user")
  }

  return response.json()
}

export async function bulkDeleteUsers(userIds: string[]) {
  const results = await Promise.allSettled(
    userIds.map((id) => deleteUser(id))
  )

  const successful = results.filter((r) => r.status === "fulfilled").length
  const failed = results.filter((r) => r.status === "rejected").length

  return { successful, failed }
}

export async function suspendUser(userId: string) {
  const response = await fetch(`${API_BASE}/admin/users/${userId}/suspend`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || "Failed to suspend user")
  }

  return response.json()
}

export async function resumeUser(userId: string) {
  const response = await fetch(`${API_BASE}/admin/users/${userId}/resume`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || "Failed to resume user")
  }

  return response.json()
}

export async function activateUser(userId: string, planId: string, billingInterval: string) {
  const response = await fetch(`${API_BASE}/admin/users/${userId}/activate`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ planId, billingInterval }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || "Failed to activate user")
  }

  return response.json()
}

export async function bulkAction(userIds: string[], action: "suspend" | "activate" | "delete", planId?: string, billingInterval?: string) {
  const response = await fetch(`${API_BASE}/admin/users/bulk-actions`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userIds, action, planId, billingInterval }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || "Failed to perform bulk action")
  }

  return response.json()
}
