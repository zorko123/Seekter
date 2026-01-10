import { NextRequest, NextResponse } from "next/server"
import { getSavedSearches, saveSearch } from "@/lib/supabase/queries/saved-searches"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import type { LeadSource, SearchCriteria, AutoDeleteOption } from "@/lib/seekter/types"

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const searchParams = request.nextUrl.searchParams
    const source = searchParams.get("source") as LeadSource | null

    const searches = await getSavedSearches(userId, source || undefined, supabase)
    return NextResponse.json({ searches })
  } catch (error: any) {
    console.error("Saved searches fetch error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch saved searches" },
      { status: getErrorStatus(error) }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const { name, source, criteria, autoDeleteDays = 7 } = body as {
      name: string
      source: LeadSource
      criteria: SearchCriteria
      autoDeleteDays?: AutoDeleteOption
    }

    const savedSearch = await saveSearch(userId, name, source, criteria, autoDeleteDays, supabase)
    return NextResponse.json({ search: savedSearch }, { status: 201 })
  } catch (error: any) {
    console.error("Save search error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to save search" },
      { status: getErrorStatus(error) }
    )
  }
}

