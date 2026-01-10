import { NextRequest, NextResponse } from "next/server"
import { markResultAsSaved } from "@/lib/supabase/queries/leads"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"

// POST - Mark a search result as saved (move to saved leads)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const { id } = await params

    const lead = await markResultAsSaved(userId, id, supabase)

    return NextResponse.json({ lead })
  } catch (error: any) {
    console.error("Save result error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to save result", code: error.code },
      { status: getErrorStatus(error) }
    )
  }
}

