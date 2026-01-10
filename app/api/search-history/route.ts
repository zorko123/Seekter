import { NextRequest, NextResponse } from "next/server"
import { getSearchHistory } from "@/lib/supabase/queries/search-runs"
import { getUserSettings } from "@/lib/supabase/queries/settings"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    
    // Get user settings to check auto-delete setting
    const settings = await getUserSettings(userId, supabase)
    const autoDeleteDays = settings.searchHistoryAutoDeleteDays
    
    const history = await getSearchHistory(userId, autoDeleteDays, supabase)
    return NextResponse.json({ history })
  } catch (error: any) {
    console.error("Search history fetch error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch search history" },
      { status: getErrorStatus(error) }
    )
  }
}
