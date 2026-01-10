import { supabase } from "../client"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { SearchRun, SearchCriteria, LeadSource } from "@/lib/seekter/types"

export async function getSearchHistory(
  userId: string, 
  autoDeleteDays: number | null | undefined,
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  
  // Auto-delete expired search runs if autoDeleteDays is set
  if (autoDeleteDays !== null && autoDeleteDays !== undefined) {
    await deleteExpiredSearchRuns(userId, autoDeleteDays, db)
  }
  
  const { data, error } = await db
    .from("search_runs")
    .select("*")
    .eq("user_id", userId)
    .order("timestamp", { ascending: false })

  if (error) throw error

  return data?.map(transformSearchRunFromDB) || []
}

export async function saveSearchRun(
  userId: string,
  source: LeadSource,
  criteria: SearchCriteria,
  leadIds: string[],
  resultsCount?: number,
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  const { data, error } = await db
    .from("search_runs")
    .insert({
      user_id: userId,
      source,
      criteria: criteria as any,
      results_count: resultsCount ?? leadIds.length,
      lead_ids: leadIds,
    })
    .select()
    .single()

  if (error) throw error
  return transformSearchRunFromDB(data)
}

/**
 * Delete search runs that have exceeded their auto_delete_days
 */
async function deleteExpiredSearchRuns(
  userId: string, 
  autoDeleteDays: number, 
  db: SupabaseClient<any>
) {
  try {
    // Calculate the cutoff date
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - autoDeleteDays)
    
    const { data: expiredRuns, error: fetchError } = await db
      .from("search_runs")
      .select("id")
      .eq("user_id", userId)
      .lt("timestamp", cutoffDate.toISOString())

    if (fetchError) {
      console.error("Error fetching expired search runs:", fetchError)
      return
    }

    if (!expiredRuns || expiredRuns.length === 0) return

    const expiredIds = expiredRuns.map(run => run.id)

    const { error: deleteError } = await db
      .from("search_runs")
      .delete()
      .in("id", expiredIds)
      .eq("user_id", userId)

    if (deleteError) {
      console.error("Error deleting expired search runs:", deleteError)
    } else {
      console.log(`Auto-deleted ${expiredIds.length} expired search runs`)
    }
  } catch (error) {
    console.error("Error in deleteExpiredSearchRuns:", error)
  }
}

function transformSearchRunFromDB(dbRun: any): SearchRun {
  return {
    id: dbRun.id,
    source: dbRun.source as LeadSource,
    criteria: dbRun.criteria as SearchCriteria,
    timestamp: dbRun.timestamp,
    resultsCount: dbRun.results_count,
    leads: dbRun.lead_ids || [],
  }
}
