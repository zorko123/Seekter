import { NextRequest, NextResponse } from "next/server"
import { deleteOutreachEvent } from "@/lib/supabase/queries/outreach"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const { eventIds } = body as { eventIds: string[] }

    if (!eventIds || !Array.isArray(eventIds) || eventIds.length === 0) {
      return NextResponse.json(
        { error: "Please provide an array of event IDs to delete" },
        { status: 400 }
      )
    }

    // Delete all events
    const deletePromises = eventIds.map(id => deleteOutreachEvent(userId, id, supabase))
    await Promise.all(deletePromises)

    return NextResponse.json({ success: true, deletedCount: eventIds.length })
  } catch (error: any) {
    console.error("Bulk delete outreach events error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete outreach events" },
      { status: getErrorStatus(error) }
    )
  }
}
