import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"

// This endpoint should be called periodically (e.g., via cron job) to check for follow-ups
// and create notifications 24 hours before the follow-up date
export async function POST(request: NextRequest) {
  try {
    const adminSupabase = createAdminClient()

    // Get current time and 24 hours from now
    const now = new Date()
    const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000)

    // Find all outreach events with follow-ups between now and 24 hours from now
    // that haven't had notifications sent yet
    const { data: upcomingFollowUps, error } = await adminSupabase
      .from("outreach_events")
      .select(`
        id,
        user_id,
        lead_id,
        next_follow_up,
        followup_notification_sent,
        leads!inner(business_name)
      `)
      .not("next_follow_up", "is", null)
      .eq("followup_notification_sent", false)
      .gte("next_follow_up", now.toISOString())
      .lte("next_follow_up", in24Hours.toISOString())

    if (error) {
      console.error("Error fetching upcoming follow-ups:", error)
      return NextResponse.json(
        { error: "Failed to fetch upcoming follow-ups" },
        { status: 500 }
      )
    }

    if (!upcomingFollowUps || upcomingFollowUps.length === 0) {
      return NextResponse.json({ 
        success: true, 
        notificationsCreated: 0,
        message: "No follow-ups requiring notifications" 
      })
    }

    // Create notifications for each user's follow-ups
    // Group by user_id to avoid duplicate notifications
    const userFollowUps = new Map<string, any[]>()
    upcomingFollowUps.forEach((event: any) => {
      const userId = event.user_id
      if (!userFollowUps.has(userId)) {
        userFollowUps.set(userId, [])
      }
      userFollowUps.get(userId)!.push(event)
    })

    // Create one notification per user with all their upcoming follow-ups (user-scoped)
    const notificationInserts = Array.from(userFollowUps.entries()).map(([userId, events]) => {
      const followUpDescriptions = events.map((event: any) => {
        const followUpDate = new Date(event.next_follow_up)
        const leadName = event.leads?.business_name || "Lead"
        return `${leadName} on ${followUpDate.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit"
        })}`
      })

      const description = followUpDescriptions.length === 1
        ? `You have a follow-up scheduled for ${followUpDescriptions[0]}`
        : `You have ${followUpDescriptions.length} follow-ups scheduled: ${followUpDescriptions.join(", ")}`

      return adminSupabase
        .from("notifications")
        .insert({
          type: "follow_up",
          title: "Follow-up Reminder",
          description,
          read: false,
          ticket_id: null,
          user_id: userId,
        })
    })

    await Promise.all(notificationInserts)

    // Mark follow-up notifications as sent
    const eventIds = upcomingFollowUps.map((e: any) => e.id)
    await adminSupabase
      .from("outreach_events")
      .update({ followup_notification_sent: true })
      .in("id", eventIds)

    return NextResponse.json({
      success: true,
      notificationsCreated: upcomingFollowUps.length,
      message: `Created ${upcomingFollowUps.length} follow-up notification(s)`
    })
  } catch (error: any) {
    console.error("Error in check-followups:", error)
    return NextResponse.json(
      { error: error.message || "Failed to check follow-ups" },
      { status: 500 }
    )
  }
}
