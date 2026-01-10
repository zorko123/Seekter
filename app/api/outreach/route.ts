import { NextRequest, NextResponse } from "next/server"
import { getOutreachEvents, createOutreachEvent } from "@/lib/supabase/queries/outreach"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import type { OutreachEvent } from "@/lib/seekter/types"

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const events = await getOutreachEvents(userId, supabase)
    return NextResponse.json({ events })
  } catch (error: any) {
    console.error("Outreach events fetch error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch outreach events" },
      { status: getErrorStatus(error) }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const event = body as Omit<OutreachEvent, "id">

    const createdEvent = await createOutreachEvent(userId, event, supabase)
    return NextResponse.json({ event: createdEvent }, { status: 201 })
  } catch (error: any) {
    console.error("Outreach event create error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create outreach event" },
      { status: getErrorStatus(error) }
    )
  }
}

