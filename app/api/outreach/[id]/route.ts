import { NextRequest, NextResponse } from "next/server"
import { updateOutreachEvent, deleteOutreachEvent } from "@/lib/supabase/queries/outreach"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import type { OutreachEvent } from "@/lib/seekter/types"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const { id } = await params
    const body = await request.json()
    const updates = body as Partial<OutreachEvent>

    const updatedEvent = await updateOutreachEvent(userId, id, updates, supabase)
    return NextResponse.json({ event: updatedEvent })
  } catch (error: any) {
    console.error("Outreach event update error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update outreach event" },
      { status: getErrorStatus(error) }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const { id } = await params

    await deleteOutreachEvent(userId, id, supabase)
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Outreach event delete error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete outreach event" },
      { status: getErrorStatus(error) }
    )
  }
}

