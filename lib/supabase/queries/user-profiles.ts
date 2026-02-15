import { supabase } from "../client"
import type { SupabaseClient } from "@supabase/supabase-js"

export interface UserProfile {
  id: string
  userId: string
  name: string | null
  isAdmin: boolean
  createdAt: string
  updatedAt: string
}

/**
 * Get user profile by user ID
 */
export async function getUserProfile(
  userId: string,
  client?: SupabaseClient<any>
): Promise<UserProfile | null> {
  const db = client || supabase
  
  const { data, error } = await db
    .from("user_profiles")
    .select("*")
    .eq("user_id", userId)
    .single()

  if (error) {
    if (error.code === "PGRST116") {
      // Not found - return null
      return null
    }
    // Check if table doesn't exist
    if (error.message?.includes("relation") && error.message?.includes("does not exist")) {
      console.error("user_profiles table does not exist. Please run the migration:")
      console.error("Go to Supabase Dashboard > SQL Editor and run: supabase/migrations/20250110_add_user_profiles.sql")
      throw new Error("Database table not found. Please run the migration in Supabase SQL Editor.")
    }
    throw error
  }

  if (!data) return null

  return {
    id: data.id,
    userId: data.user_id,
    name: data.name,
    isAdmin: data.is_admin || false,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  }
}

/**
 * Update user profile
 */
export async function updateUserProfile(
  userId: string,
  updates: { name?: string | null },
  client?: SupabaseClient<any>
): Promise<UserProfile> {
  const db = client || supabase
  
  const { data, error } = await db
    .from("user_profiles")
    .update({
      name: updates.name,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .select()
    .single()

  if (error) throw error

  return {
    id: data.id,
    userId: data.user_id,
    name: data.name,
    isAdmin: data.is_admin || false,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  }
}

/**
 * Check if user is admin
 */
export async function isAdmin(
  userId: string,
  client?: SupabaseClient<any>
): Promise<boolean> {
  const profile = await getUserProfile(userId, client)
  return profile?.isAdmin || false
}
