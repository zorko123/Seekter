const API_BASE = "/api"

export interface UserProfile {
  id: string
  userId: string
  name: string | null
  isAdmin: boolean
  createdAt: string
  updatedAt: string
}

export async function getUserProfile(): Promise<UserProfile> {
  const response = await fetch(`${API_BASE}/user-profile`)
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const error: any = new Error(errorData.error || "Failed to fetch user profile")
    error.status = response.status
    throw error
  }
  const data = await response.json()
  return data.profile
}

export async function updateUserProfile(updates: { name?: string | null }): Promise<UserProfile> {
  const response = await fetch(`${API_BASE}/user-profile`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(errorData.error || "Failed to update user profile")
  }
  const data = await response.json()
  return data.profile
}

export async function changeEmail(newEmail: string): Promise<{ success: boolean; message: string }> {
  const response = await fetch(`${API_BASE}/user-profile/change-email`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ newEmail }),
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(errorData.error || "Failed to change email")
  }
  const data = await response.json()
  return data
}
