const API_BASE = "/api"

export interface UserSettings {
  defaultMaxResults: number
  defaultPlatform: string | null
  aiTone: string
  aiFocusArea: string
  aiServiceExpertise?: string | null
  aiModel?: string
  searchHistoryAutoDeleteDays?: number | null // null means "never"
}

export async function fetchSettings(): Promise<UserSettings> {
  const response = await fetch(`${API_BASE}/settings`)
  if (!response.ok) throw new Error("Failed to fetch settings")
  const data = await response.json()
  return data.settings
}

export async function updateSettings(
  updates: Partial<UserSettings>
): Promise<UserSettings> {
  const response = await fetch(`${API_BASE}/settings`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  })
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const errorMessage = errorData.error || `Failed to update settings (${response.status})`
    throw new Error(errorMessage)
  }
  const data = await response.json()
  return data.settings
}

