import { NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

// Admin dashboard only: ticket, user, plan_change. Patch notes / system status show in main app bell, not here.
const ADMIN_NOTIFICATION_TYPES = ["ticket", "user", "plan_change"] as const

function formatNotification(notification: any, readOverride?: boolean) {
  let createdAt = notification.created_at || notification.createdAt
  if (createdAt && typeof createdAt === "string") {
    const date = new Date(createdAt)
    createdAt = isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString()
  } else if (!createdAt) {
    createdAt = new Date().toISOString()
  }
  const read = readOverride !== undefined ? readOverride : (notification.read || false)
  return {
    id: notification.id,
    ticketId: notification.ticket_id,
    type: notification.type,
    title: notification.title,
    description: notification.description,
    read,
    createdAt,
  }
}

export async function GET() {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const adminSupabase = createAdminClient()
    const { data, error } = await adminSupabase
      .from("notifications")
      .select("*")
      .in("type", [...ADMIN_NOTIFICATION_TYPES])
      .order("created_at", { ascending: false })

    if (error) {
      if (error.message?.includes("relation") && error.message?.includes("does not exist")) {
        return NextResponse.json(
          {
            error: "Database table 'notifications' does not exist.",
            migrationInstructions: "Run: supabase/migrations/20250111_add_tickets_and_notifications.sql",
          },
          { status: 500 }
        )
      }
      throw error
    }

    const list = data || []
    const ids = list.map((n: any) => n.id)
    let readIds = new Set<string>()
    if (ids.length > 0) {
      const { data: reads } = await adminSupabase
        .from("notification_reads")
        .select("notification_id")
        .eq("user_id", userId)
        .in("notification_id", ids)
      readIds = new Set((reads || []).map((r: any) => r.notification_id))
    }
    const notifications = list.map((n: any) =>
      formatNotification(n, n.user_id == null ? readIds.has(n.id) : undefined)
    )

    return NextResponse.json({ notifications })
  } catch (error: any) {
    console.error("Error fetching admin notifications:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch notifications" },
      { status: 500 }
    )
  }
}
