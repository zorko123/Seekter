import { supabase } from "../client"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { SavedSearch, LeadSource, SearchCriteria, AutoDeleteOption } from "@/lib/seekter/types"

export async function getSavedSearches(userId: string, source?: LeadSource, client?: SupabaseClient<any>) {
  const db = client || supabase
  
  // First, delete expired searches (auto-cleanup on fetch)
  await deleteExpiredSearches(userId, db)
  
  let query = db
    .from("saved_searches")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })

  if (source) {
    query = query.eq("source", source)
  }

  const { data, error } = await query

  if (error) throw error

  return data?.map(transformSavedSearchFromDB) || []
}

export async function saveSearch(
  userId: string,
  name: string,
  source: LeadSource,
  criteria: SearchCriteria,
  autoDeleteDays: AutoDeleteOption = 7,
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  const { data, error } = await db
    .from("saved_searches")
    .insert({
      user_id: userId,
      name,
      source,
      criteria: criteria as any,
      auto_delete_days: autoDeleteDays,
    })
    .select()
    .single()

  if (error) throw error
  return transformSavedSearchFromDB(data)
}

export async function updateSavedSearchAutoDelete(
  userId: string,
  searchId: string,
  autoDeleteDays: AutoDeleteOption,
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  const { data, error } = await db
    .from("saved_searches")
    .update({ auto_delete_days: autoDeleteDays })
    .eq("id", searchId)
    .eq("user_id", userId)
    .select()
    .single()

  if (error) throw error
  return transformSavedSearchFromDB(data)
}

export async function deleteSavedSearch(userId: string, searchId: string, client?: SupabaseClient<any>) {
  const db = client || supabase
  const { error } = await db
    .from("saved_searches")
    .delete()
    .eq("id", searchId)
    .eq("user_id", userId)

  if (error) throw error
}

/**
 * Delete saved searches that have exceeded their auto_delete_days
 * This runs automatically when fetching searches
 */
async function deleteExpiredSearches(userId: string, db: SupabaseClient<any>) {
  try {
    // Get all searches with auto_delete_days set (not null)
    const { data: searches, error: fetchError } = await db
      .from("saved_searches")
      .select("id, created_at, auto_delete_days")
      .eq("user_id", userId)
      .not("auto_delete_days", "is", null)

    if (fetchError) {
      console.error("Error fetching searches for cleanup:", fetchError)
      return
    }

    if (!searches || searches.length === 0) return

    const now = new Date()
    const expiredIds: string[] = []

    for (const search of searches) {
      if (search.auto_delete_days === null) continue
      
      const createdAt = new Date(search.created_at)
      const expirationDate = new Date(createdAt.getTime() + search.auto_delete_days * 24 * 60 * 60 * 1000)
      
      if (now > expirationDate) {
        expiredIds.push(search.id)
      }
    }

    if (expiredIds.length > 0) {
      const { error: deleteError } = await db
        .from("saved_searches")
        .delete()
        .in("id", expiredIds)
        .eq("user_id", userId)

      if (deleteError) {
        console.error("Error deleting expired searches:", deleteError)
      } else {
        console.log(`Auto-deleted ${expiredIds.length} expired saved searches`)
      }
    }
  } catch (error) {
    console.error("Error in deleteExpiredSearches:", error)
  }
}

function transformSavedSearchFromDB(dbSearch: any): SavedSearch {
  return {
    id: dbSearch.id,
    name: dbSearch.name,
    source: dbSearch.source as LeadSource,
    criteria: dbSearch.criteria as SearchCriteria,
    createdAt: dbSearch.created_at,
    autoDeleteDays: dbSearch.auto_delete_days,
  }
}
