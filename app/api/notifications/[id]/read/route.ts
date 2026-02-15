import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const userId = await requireAuthServer()
    const { id: notificationId } = await Promise.resolve(context.params)
    const adminSupabase = createAdminClient()

    const { data: notification, error: fetchError } = await adminSupabase
      .from("notifications")
      .select("id, user_id, ticket_id")
      .eq("id", notificationId)
      .single()

    if (fetchError || !notification) {
      return NextResponse.json({ error: "Notification not found" }, { status: 404 })
    }

    const isBroadcast = notification.user_id == null

    if (isBroadcast) {
      await adminSupabase.from("notification_reads").upsert(
        { user_id: userId, notification_id: notificationId, read_at: new Date().toISOString() },
        { onConflict: "user_id,notification_id" }
      )
      return NextResponse.json({ success: true })
    }

    const isOwn = notification.user_id === userId
    if (isOwn) {
      const { error: updateError } = await adminSupabase
        .from("notifications")
        .update({ read: true, read_at: new Date().toISOString() })
        .eq("id", notificationId)
      if (updateError) throw updateError
      return NextResponse.json({ success: true })
    }

    const supabase = await createServerClient()
    const { data: userTickets } = await supabase
      .from("tickets")
      .select("id")
      .eq("user_id", userId)
    const ticketIds = userTickets?.map((t: any) => t.id) || []
    const isOwnTicket = notification.ticket_id && ticketIds.includes(notification.ticket_id)
    if (isOwnTicket) {
      const { error: updateError } = await adminSupabase
        .from("notifications")
        .update({ read: true, read_at: new Date().toISOString() })
        .eq("id", notificationId)
      if (updateError) throw updateError
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  } catch (error: any) {
    console.error("Error marking notification as read:", error)
    return NextResponse.json(
      { error: error.message || "Failed to mark notification as read" },
      { status: 500 }
    )
  }
}
