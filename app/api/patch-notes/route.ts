import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"

// GET: Fetch published patch notes (public, but requires auth)
export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient()

    // Fetch only published patch notes
    const { data: patchNotes, error } = await supabase
      .from("patch_notes")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: false })

    if (error) {
      console.error("Error fetching patch notes:", error)
      return NextResponse.json({ error: "Failed to fetch patch notes" }, { status: 500 })
    }

    return NextResponse.json({ patchNotes: patchNotes || [] })
  } catch (error: any) {
    console.error("Error in GET /api/patch-notes:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch patch notes" },
      { status: 500 }
    )
  }
}
