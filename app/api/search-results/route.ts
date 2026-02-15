import { NextRequest, NextResponse } from "next/server"
import { getWebsiteResults, getClientResults, saveSearchResults, clearSearchResults } from "@/lib/supabase/queries/leads"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"

// GET - Fetch search results
export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const searchParams = request.nextUrl.searchParams
    const resultSource = searchParams.get("source") as "find-websites" | "find-clients" | null

    if (!resultSource) {
      return NextResponse.json(
        { error: "source parameter is required" },
        { status: 400 }
      )
    }

    let results
    if (resultSource === "find-websites") {
      results = await getWebsiteResults(userId, supabase)
    } else {
      results = await getClientResults(userId, supabase)
    }

    return NextResponse.json({ results })
  } catch (error: any) {
    console.error("Search results fetch error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch search results" },
      { status: getErrorStatus(error) }
    )
  }
}

// POST - Save new search results (replaces existing)
export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    const userEmail = user?.email || null
    
    const body = await request.json()
    const { results, resultSource, searchNiche, searchCity } = body

    if (!resultSource || !["find-websites", "find-clients"].includes(resultSource)) {
      return NextResponse.json(
        { error: "Valid resultSource is required (find-websites or find-clients)" },
        { status: 400 }
      )
    }

    if (!Array.isArray(results)) {
      return NextResponse.json(
        { error: "results must be an array" },
        { status: 400 }
      )
    }

    // Clear existing results for this source
    await clearSearchResults(userId, resultSource, supabase)

    // Save new results (duplicates will be filtered and saved to rejected_leads)
    const savedResults = await saveSearchResults(
      userId, 
      results, 
      resultSource, 
      supabase,
      userEmail,
      searchNiche || null,
      searchCity || null
    )

    return NextResponse.json({ results: savedResults })
  } catch (error: any) {
    console.error("Search results save error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to save search results" },
      { status: getErrorStatus(error) }
    )
  }
}

// DELETE - Clear search results for a source
export async function DELETE(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const searchParams = request.nextUrl.searchParams
    const resultSource = searchParams.get("source") as "find-websites" | "find-clients" | null

    if (!resultSource) {
      return NextResponse.json(
        { error: "source parameter is required" },
        { status: 400 }
      )
    }

    await clearSearchResults(userId, resultSource, supabase)

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Search results delete error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to clear search results" },
      { status: getErrorStatus(error) }
    )
  }
}

