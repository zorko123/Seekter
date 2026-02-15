import { createServerClient } from "@/lib/supabase/server"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

/**
 * Check if the current user is an admin (server-side)
 */
export async function requireAdmin(): Promise<void> {
  const supabase = await createServerClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  
  if (error || !user) {
    throw new Error("Unauthorized")
  }
  
  const userIsAdmin = await isAdmin(user.id, supabase)
  
  if (!userIsAdmin) {
    throw new Error("Admin access required")
  }
}

/**
 * Check if the current user is an admin (server-side)
 * Returns boolean instead of throwing
 */
export async function checkIsAdmin(): Promise<boolean> {
  try {
    const supabase = await createServerClient()
    const { data: { user }, error } = await supabase.auth.getUser()
    
    if (error || !user) {
      return false
    }
    
    return await isAdmin(user.id, supabase)
  } catch {
    return false
  }
}
