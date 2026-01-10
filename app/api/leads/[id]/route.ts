import { NextRequest, NextResponse } from "next/server"
import { getLeadById, updateLead, deleteLead } from "@/lib/supabase/queries/leads"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import type { Lead } from "@/lib/seekter/types"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const { id } = await params

    const lead = await getLeadById(userId, id, supabase)
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    }

    return NextResponse.json({ lead })
  } catch (error: any) {
    console.error("Lead fetch error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch lead" },
      { status: getErrorStatus(error) }
    )
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const { id } = await params
    const body = await request.json()
    const updates = body as Partial<Lead>

    const updatedLead = await updateLead(userId, id, updates, supabase)
    return NextResponse.json({ lead: updatedLead })
  } catch (error: any) {
    console.error("Lead update error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update lead" },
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

    await deleteLead(userId, id, supabase)
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Lead delete error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete lead" },
      { status: getErrorStatus(error) }
    )
  }
}

