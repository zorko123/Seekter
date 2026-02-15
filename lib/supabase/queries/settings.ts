import { supabase } from "../client"
import type { SupabaseClient } from "@supabase/supabase-js"

export interface UserSettings {
  defaultMaxResults: number
  defaultPlatform: string | null
  aiTone: string
  aiFocusArea: string
  aiServiceExpertise?: string | null // User's service expertise (e.g., "Webflow", "design", "automation")
  aiModel?: string
  searchHistoryAutoDeleteDays?: number | null // null means "never"
}

export async function getUserSettings(userId: string, client?: SupabaseClient<any>): Promise<UserSettings> {
  const db = client || supabase
  const { data, error } = await db
    .from("user_settings")
    .select("*")
    .eq("user_id", userId)
    .single()

  if (error && error.code !== "PGRST116") {
    // PGRST116 is "not found" - we'll create default settings
    throw error
  }

  if (!data) {
    // Create default settings
    return await createDefaultSettings(userId, client)
  }

  return {
    defaultMaxResults: data.default_max_results,
    defaultPlatform: data.default_platform,
    aiTone: data.ai_tone,
    aiFocusArea: data.ai_focus_area,
    aiServiceExpertise: data.ai_service_expertise || null,
    aiModel: data.ai_model || "auto",
    searchHistoryAutoDeleteDays: data.search_history_auto_delete_days ?? 7,
  }
}

export async function updateUserSettings(
  userId: string,
  updates: Partial<UserSettings>,
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  
  // Check if settings exist
  const { data: existing } = await db
    .from("user_settings")
    .select("*")
    .eq("user_id", userId)
    .single()

  const updateData: any = {}
  if (updates.defaultMaxResults !== undefined) updateData.default_max_results = updates.defaultMaxResults
  if (updates.defaultPlatform !== undefined) updateData.default_platform = updates.defaultPlatform
  if (updates.aiTone !== undefined) updateData.ai_tone = updates.aiTone
  if (updates.aiFocusArea !== undefined) updateData.ai_focus_area = updates.aiFocusArea
  if (updates.aiServiceExpertise !== undefined) updateData.ai_service_expertise = updates.aiServiceExpertise || null
  if (updates.aiModel !== undefined) updateData.ai_model = updates.aiModel
  if (updates.searchHistoryAutoDeleteDays !== undefined) updateData.search_history_auto_delete_days = updates.searchHistoryAutoDeleteDays

  let data, error

  if (existing) {
    // Update existing record
    const result = await db
      .from("user_settings")
      .update(updateData)
      .eq("user_id", userId)
      .select()
      .single()
    data = result.data
    error = result.error
  } else {
    // Insert new record with defaults
    const result = await db
      .from("user_settings")
      .insert({
        user_id: userId,
        default_max_results: updates.defaultMaxResults ?? 10,
        default_platform: updates.defaultPlatform ?? null,
        ai_tone: updates.aiTone ?? "professional",
        ai_focus_area: updates.aiFocusArea ?? "all",
        ai_service_expertise: updates.aiServiceExpertise ?? null,
        ai_model: updates.aiModel ?? "auto",
        search_history_auto_delete_days: updates.searchHistoryAutoDeleteDays ?? 7,
      })
      .select()
      .single()
    data = result.data
    error = result.error
  }

  if (error) throw error

  return {
    defaultMaxResults: data.default_max_results,
    defaultPlatform: data.default_platform,
    aiTone: data.ai_tone,
    aiFocusArea: data.ai_focus_area,
    aiServiceExpertise: data.ai_service_expertise || null,
    aiModel: data.ai_model || "auto",
    searchHistoryAutoDeleteDays: data.search_history_auto_delete_days ?? 7,
  }
}

async function createDefaultSettings(userId: string, client?: SupabaseClient<any>): Promise<UserSettings> {
  const db = client || supabase
  const { data, error } = await db
    .from("user_settings")
    .insert({
      user_id: userId,
      default_max_results: 10,
      default_platform: null,
      ai_tone: "professional",
      ai_focus_area: "all",
      ai_service_expertise: null,
      ai_model: "auto",
      search_history_auto_delete_days: 7,
    })
    .select()
    .single()

  if (error) throw error

  return {
    defaultMaxResults: data.default_max_results,
    defaultPlatform: data.default_platform,
    aiTone: data.ai_tone,
    aiFocusArea: data.ai_focus_area,
    aiServiceExpertise: data.ai_service_expertise || null,
    aiModel: data.ai_model || "auto",
    searchHistoryAutoDeleteDays: data.search_history_auto_delete_days ?? 7,
  }
}
