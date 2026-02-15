import { supabase } from "../client"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { OutreachEvent, OutreachChannel } from "@/lib/seekter/types"

export async function getOutreachEvents(userId: string, client?: SupabaseClient<any>) {
  const db = client || supabase
  const { data, error } = await db
    .from("outreach_events")
    .select("*")
    .eq("user_id", userId)
    .order("contacted_at", { ascending: false })

  if (error) throw error

  return data?.map(transformOutreachFromDB) || []
}

export async function createOutreachEvent(
  userId: string,
  event: Omit<OutreachEvent, "id">,
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  const { data, error } = await db
    .from("outreach_events")
    .insert({
      user_id: userId,
      lead_id: event.leadId,
      channel: event.channel,
      contacted_at: event.contactedAt,
      next_follow_up: event.nextFollowUp || null,
      outcome: event.outcome || null,
      notes: event.notes || null,
      followup_notification_sent: false, // Reset notification flag for new follow-ups
    })
    .select()
    .single()

  if (error) throw error
  return transformOutreachFromDB(data)
}

export async function updateOutreachEvent(
  userId: string,
  eventId: string,
  updates: Partial<OutreachEvent>,
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  const updateData: any = {}
  if (updates.channel !== undefined) updateData.channel = updates.channel
  // Handle nextFollowUp: if undefined, set to null to clear it; if defined, use the value
  if (updates.nextFollowUp !== undefined) {
    updateData.next_follow_up = updates.nextFollowUp || null
    // Reset notification flag when follow-up date changes
    updateData.followup_notification_sent = false
  }
  if (updates.outcome !== undefined) {
    updateData.outcome = updates.outcome || null
  }
  if (updates.notes !== undefined) {
    updateData.notes = updates.notes || null
  }

  // Check if there are any updates to make
  if (Object.keys(updateData).length === 0) {
    // No updates, just fetch and return the existing event
    const { data, error } = await db
      .from("outreach_events")
      .select("*")
      .eq("id", eventId)
      .eq("user_id", userId)
      .single()

    if (error) throw error
    if (!data) throw new Error("Outreach event not found")
    return transformOutreachFromDB(data)
  }

  // First verify the event exists and belongs to the user
  const { data: existingData, error: checkError } = await db
    .from("outreach_events")
    .select("id")
    .eq("id", eventId)
    .eq("user_id", userId)
    .single()

  if (checkError || !existingData) {
    throw new Error("Outreach event not found or you don't have permission to update it")
  }

  // Perform the update
  const { data, error } = await db
    .from("outreach_events")
    .update(updateData)
    .eq("id", eventId)
    .eq("user_id", userId)
    .select()
    .single()

  if (error) throw error
  if (!data) throw new Error("Failed to update outreach event")
  return transformOutreachFromDB(data)
}

export async function deleteOutreachEvent(
  userId: string,
  eventId: string,
  client?: SupabaseClient<any>
) {
  const db = client || supabase
  
  // First verify the event exists and belongs to the user
  const { data: existingData, error: checkError } = await db
    .from("outreach_events")
    .select("id")
    .eq("id", eventId)
    .eq("user_id", userId)
    .single()

  if (checkError || !existingData) {
    throw new Error("Outreach event not found or you don't have permission to delete it")
  }

  // Perform the delete
  const { data, error } = await db
    .from("outreach_events")
    .delete()
    .eq("id", eventId)
    .eq("user_id", userId)
    .select()

  if (error) throw error
  
  // Verify that a row was actually deleted
  if (!data || data.length === 0) {
    throw new Error("Failed to delete outreach event - no rows were deleted")
  }
}

function transformOutreachFromDB(dbEvent: any): OutreachEvent {
  return {
    id: dbEvent.id,
    leadId: dbEvent.lead_id,
    channel: dbEvent.channel as OutreachChannel,
    contactedAt: dbEvent.contacted_at,
    nextFollowUp: dbEvent.next_follow_up || undefined,
    outcome: dbEvent.outcome || undefined,
    notes: dbEvent.notes || undefined,
  }
}

