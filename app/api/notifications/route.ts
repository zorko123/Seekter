import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"

const READ_NOTIFICATIONS_DELETE_AFTER_DAYS = 7

// Broadcast = system/monetization with no user_id; read state is per-user in notification_reads.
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

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()

    // Delete read notifications older than 7 days (same pattern as search-history autodelete)
    try {
      const adminSupabase = createAdminClient()
      const cutoff = new Date()
      cutoff.setDate(cutoff.getDate() - READ_NOTIFICATIONS_DELETE_AFTER_DAYS)
      await adminSupabase
        .from("notifications")
        .delete()
        .eq("read", true)
        .not("read_at", "is", null)
        .lt("read_at", cutoff.toISOString())
    } catch (_) {
      // Non-fatal: continue and return notifications even if cleanup fails
    }

    // Check if user is admin and get account creation time (so new users only see notifications created after they joined)
    const { data: profile } = await supabase
      .from("user_profiles")
      .select("is_admin, created_at")
      .eq("user_id", userId)
      .single()

    const isAdmin = profile?.is_admin || false
    const accountCreatedAt = profile?.created_at
      ? new Date(profile.created_at).toISOString()
      : null

    const adminSupabase = createAdminClient()

    // On the main app (homepage, /notifications), admins only see their own lead/ai_insight/follow_up.
    // System status, patch notes, monetization articles are admin-created and only shown in /backend so they don't stay "unread" here.
    if (isAdmin) {
      const { data, error } = await adminSupabase
        .from("notifications")
        .select("*")
        .eq("user_id", userId)
        .in("type", ["lead", "ai_insight", "follow_up"])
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

      const list = (data || []).map((n: any) => formatNotification(n, undefined))
      return NextResponse.json({
        notifications: list,
        allowedTypes: ["lead", "ai_insight", "follow_up"],
      })
    }

    // Regular users: system, monetization (only those created on or after account creation), and own lead/ai_insight/follow_up.
    const systemQuery = adminSupabase
      .from("notifications")
      .select("*")
      .eq("type", "system")
      .is("ticket_id", null)
    const monetizationQuery = adminSupabase
      .from("notifications")
      .select("*")
      .eq("type", "monetization")
      .is("ticket_id", null)
    if (accountCreatedAt) {
      systemQuery.gte("created_at", accountCreatedAt)
      monetizationQuery.gte("created_at", accountCreatedAt)
    }
    const queries: Promise<any>[] = [
      Promise.resolve(systemQuery),
      Promise.resolve(monetizationQuery),
      Promise.resolve(
        adminSupabase
          .from("notifications")
          .select("*")
          .eq("user_id", userId)
          .in("type", ["lead", "ai_insight", "follow_up"])
      ),
    ]

    const results = await Promise.all(queries)

    const notificationMap = new Map()
    for (const result of results) {
      if (result.error) {
        if (result.error.message?.includes("relation") && result.error.message?.includes("does not exist")) {
          return NextResponse.json(
            {
              error: "Database table 'notifications' does not exist.",
              migrationInstructions: "Run: supabase/migrations/20250111_add_tickets_and_notifications.sql",
            },
            { status: 500 }
          )
        }
        throw result.error
      }
      result.data?.forEach((notification: any) => {
        if (!notificationMap.has(notification.id)) {
          notificationMap.set(notification.id, notification)
        }
      })
    }

    const allNotifications = Array.from(notificationMap.values())
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

    const broadcastIds = allNotifications.filter((n: any) => n.user_id == null).map((n: any) => n.id)
    let readBroadcastIds = new Set<string>()
    if (broadcastIds.length > 0) {
      const { data: reads } = await adminSupabase
        .from("notification_reads")
        .select("notification_id")
        .eq("user_id", userId)
        .in("notification_id", broadcastIds)
      readBroadcastIds = new Set((reads || []).map((r: any) => r.notification_id))
    }

    return NextResponse.json({
      notifications: allNotifications.map((n: any) =>
        formatNotification(n, n.user_id == null ? readBroadcastIds.has(n.id) : undefined)
      ),
      allowedTypes: ["system", "monetization", "lead", "ai_insight", "follow_up"],
    })
  } catch (error: any) {
    console.error("Error fetching notifications:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch notifications" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const { type, title, description } = body

    // Validate type
    if (!["lead", "ai_insight"].includes(type)) {
      return NextResponse.json(
        { error: "Invalid notification type. Must be 'lead' or 'ai_insight'" },
        { status: 400 }
      )
    }

    // Validate required fields
    if (!title || !description) {
      return NextResponse.json(
        { error: "Title and description are required" },
        { status: 400 }
      )
    }

    // Create notification
    const { data, error } = await supabase
      .from("notifications")
      .insert({
        user_id: userId,
        type,
        title,
        description,
        read: false,
      })
      .select()
      .single()

    if (error) {
      console.error("Error creating notification:", error)
      return NextResponse.json(
        { error: error.message || "Failed to create notification" },
        { status: 500 }
      )
    }

    return NextResponse.json({ notification: data })
  } catch (error: any) {
    console.error("Error creating notification:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create notification" },
      { status: 500 }
    )
  }
}
