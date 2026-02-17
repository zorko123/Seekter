import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

export async function PATCH(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const serverClient = await createServerClient()
    const adminClient = createAdminClient()
    const userIsAdmin = await isAdmin(userId, serverClient)

    let accountCreatedAt: string | null = null
    if (!userIsAdmin) {
      const { data: profile } = await serverClient
        .from("user_profiles")
        .select("created_at")
        .eq("user_id", userId)
        .single()
      if (profile?.created_at) accountCreatedAt = new Date(profile.created_at).toISOString()
    }

    const { data: userTickets } = await serverClient
      .from("tickets")
      .select("id")
      .eq("user_id", userId)
    const ticketIds = userTickets?.map((t: any) => t.id) || []

    const systemQuery = adminClient.from("notifications").select("id, user_id").eq("type", "system").is("ticket_id", null)
    const monetizationQuery = adminClient.from("notifications").select("id, user_id").eq("type", "monetization").is("ticket_id", null)
    if (accountCreatedAt) {
      systemQuery.gte("created_at", accountCreatedAt)
      monetizationQuery.gte("created_at", accountCreatedAt)
    }

    const queries: Promise<any>[] = [
      Promise.resolve(systemQuery),
      Promise.resolve(monetizationQuery),
      Promise.resolve(adminClient.from("notifications").select("id, user_id").eq("user_id", userId).in("type", ["lead", "ai_insight", "follow_up"])),
      ticketIds.length > 0
        ? Promise.resolve(adminClient.from("notifications").select("id, user_id").in("ticket_id", ticketIds))
        : Promise.resolve({ data: [] }),
    ]
    if (userIsAdmin) {
      queries.push(Promise.resolve(adminClient.from("notifications").select("id, user_id").eq("type", "ticket")))
      queries.push(Promise.resolve(adminClient.from("notifications").select("id, user_id").eq("type", "plan_change")))
    }
    const results = await Promise.all(queries)

    const broadcastIds: string[] = []
    const personalIds: string[] = []

    for (const res of results) {
      if (res.error) throw res.error
      ;(res.data || []).forEach((n: any) => {
        if (n.user_id == null) broadcastIds.push(n.id)
        else personalIds.push(n.id)
      })
    }

    const readAt = new Date().toISOString()

    if (broadcastIds.length > 0) {
      await adminClient.from("notification_reads").upsert(
        broadcastIds.map((notification_id) => ({ user_id: userId, notification_id, read_at: readAt })),
        { onConflict: "user_id,notification_id" }
      )
    }

    if (personalIds.length > 0) {
      const { error } = await adminClient
        .from("notifications")
        .update({ read: true, read_at: readAt })
        .in("id", personalIds)
      if (error) throw error
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error marking all notifications as read:", error)
    return NextResponse.json(
      { error: error.message || "Failed to mark all notifications as read" },
      { status: 500 }
    )
  }
}
