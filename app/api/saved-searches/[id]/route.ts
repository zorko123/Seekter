import { NextRequest, NextResponse } from "next/server"
import { deleteSavedSearch, updateSavedSearchAutoDelete } from "@/lib/supabase/queries/saved-searches"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import type { AutoDeleteOption } from "@/lib/seekter/types"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const { id } = await params
    const body = await request.json()
    const { autoDeleteDays } = body as { autoDeleteDays: AutoDeleteOption }

    const updatedSearch = await updateSavedSearchAutoDelete(userId, id, autoDeleteDays, supabase)
    return NextResponse.json({ search: updatedSearch })
  } catch (error: any) {
    console.error("Update saved search error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update saved search" },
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

    await deleteSavedSearch(userId, id, supabase)
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Delete saved search error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete saved search" },
      { status: getErrorStatus(error) }
    )
  }
}

