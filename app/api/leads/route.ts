import { NextRequest, NextResponse } from "next/server"
import { getSavedLeads, saveLead } from "@/lib/supabase/queries/leads"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import type { Lead } from "@/lib/seekter/types"

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const searchParams = request.nextUrl.searchParams

    const filters = {
      source: searchParams.get("source") as "website" | "client" | undefined,
      status: searchParams.get("status") || undefined,
      searchQuery: searchParams.get("searchQuery") || searchParams.get("q") || undefined,
    }

    // Only return saved leads (not search results)
    const leads = await getSavedLeads(userId, filters, supabase)
    return NextResponse.json({ leads })
  } catch (error: any) {
    console.error("Leads fetch error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch leads" },
      { status: getErrorStatus(error) }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const lead = body as Omit<Lead, "id" | "createdAt" | "updatedAt">

    // Save as a saved lead (isSaved = true)
    const savedLead = await saveLead(userId, lead, { isSaved: true }, supabase)
    
    return NextResponse.json({ lead: savedLead }, { status: 201 })
  } catch (error: any) {
    console.error("Lead save error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to save lead", code: error.code },
      { status: getErrorStatus(error) }
    )
  }
}

