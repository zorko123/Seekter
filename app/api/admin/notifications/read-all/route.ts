import { NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

/** Mark all admin-visible notifications (ticket, user, plan_change) as read for the current admin. */
const ADMIN_TYPES = ["ticket", "user", "plan_change"] as const

export async function PATCH() {
  try {
    const userId = await requireAuthServer()
    const serverClient = await createServerClient()
    const userIsAdmin = await isAdmin(userId, serverClient)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const adminClient = createAdminClient()
    const { data: list, error } = await adminClient
      .from("notifications")
      .select("id, user_id")
      .in("type", [...ADMIN_TYPES])

    if (error) throw error

    const broadcastIds: string[] = []
    const personalIds: string[] = []
    ;(list || []).forEach((n: any) => {
      if (n.user_id == null) broadcastIds.push(n.id)
      else personalIds.push(n.id)
    })

    const readAt = new Date().toISOString()

    if (broadcastIds.length > 0) {
      await adminClient.from("notification_reads").upsert(
        broadcastIds.map((notification_id) => ({ user_id: userId, notification_id, read_at: readAt })),
        { onConflict: "user_id,notification_id" }
      )
    }

    if (personalIds.length > 0) {
      await adminClient
        .from("notifications")
        .update({ read: true, read_at: readAt })
        .in("id", personalIds)
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error marking admin notifications as read:", error)
    return NextResponse.json(
      { error: error.message || "Failed to mark all as read" },
      { status: 500 }
    )
  }
}
