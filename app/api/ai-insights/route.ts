import { NextRequest, NextResponse } from "next/server"
import { getAiInsights } from "@/lib/supabase/queries/ai-insights"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const searchParams = request.nextUrl.searchParams

    const filters = {
      source: searchParams.get("source") as "website" | "no-website" | undefined,
    }

    const insights = await getAiInsights(userId, filters, supabase)
    return NextResponse.json({ insights })
  } catch (error: any) {
    console.error("AI insights fetch error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch AI insights" },
      { status: getErrorStatus(error) }
    )
  }
}

