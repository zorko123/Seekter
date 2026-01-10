import { NextRequest, NextResponse } from "next/server"
import { bulkUpdateLeads, bulkDeleteLeads } from "@/lib/supabase/queries/leads"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"

export async function PATCH(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const { leadIds, updates } = body as {
      leadIds: string[]
      updates: { status?: string; tags?: string[] }
    }

    if (!leadIds || !Array.isArray(leadIds) || leadIds.length === 0) {
      return NextResponse.json(
        { error: "leadIds array is required" },
        { status: 400 }
      )
    }

    await bulkUpdateLeads(userId, leadIds, updates, supabase)
    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to update leads" },
      { status: getErrorStatus(error) }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const { leadIds } = body as { leadIds: string[] }

    if (!leadIds || !Array.isArray(leadIds) || leadIds.length === 0) {
      return NextResponse.json(
        { error: "leadIds array is required" },
        { status: 400 }
      )
    }

    await bulkDeleteLeads(userId, leadIds, supabase)
    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to delete leads" },
      { status: getErrorStatus(error) }
    )
  }
}

