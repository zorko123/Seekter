import { NextRequest, NextResponse } from "next/server"
import { deleteAiInsight } from "@/lib/supabase/queries/ai-insights"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const { id } = await params

    await deleteAiInsight(id, userId, supabase)
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("AI insight delete error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete AI insight" },
      { status: getErrorStatus(error) }
    )
  }
}

