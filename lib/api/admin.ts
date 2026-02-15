const API_BASE = "/api"

/**
 * Check if current user is admin (client-side)
 */
export async function checkIsAdmin(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/admin/check`)
    if (!response.ok) return false
    const data = await response.json()
    return data.isAdmin || false
  } catch {
    return false
  }
}
