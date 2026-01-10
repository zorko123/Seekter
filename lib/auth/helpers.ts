import { supabase } from "@/lib/supabase/client"
import { createServerClient } from "@/lib/supabase/server"

/**
 * Get the current user ID from Supabase Auth
 * Returns null if user is not authenticated
 */
export async function getCurrentUserId(): Promise<string | null> {
  try {
    const { data: { user }, error } = await supabase.auth.getUser()
    
    if (error || !user) {
      return null
    }
    
    return user.id
  } catch (error) {
    console.error("Error getting user:", error)
    return null
  }
}

/**
 * Get the current user ID from server-side Supabase client
 */
export async function getCurrentUserIdServer(): Promise<string | null> {
  try {
    const supabaseServer = await createServerClient()
    const { data: { user }, error } = await supabaseServer.auth.getUser()
    
    if (error || !user) {
      return null
    }
    
    return user.id
  } catch (error) {
    console.error("Error getting user:", error)
    return null
  }
}

/**
 * Check if user is authenticated and return user ID
 * Throws error if not authenticated
 */
export async function requireAuth(): Promise<string> {
  const userId = await getCurrentUserId()
  if (!userId) {
    throw new Error("Unauthorized - Please sign in to continue")
  }
  return userId
}

/**
 * Check if user is authenticated on server side
 * Throws error with "Unauthorized" message if not authenticated
 */
export async function requireAuthServer(): Promise<string> {
  const userId = await getCurrentUserIdServer()
  if (!userId) {
    throw new Error("Unauthorized")
  }
  return userId
}

/**
 * Helper to get appropriate HTTP status code for errors
 */
export function getErrorStatus(error: any): number {
  if (error?.message?.includes("Unauthorized")) {
    return 401
  }
  return 500
}

