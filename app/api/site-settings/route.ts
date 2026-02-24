import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  try {
    const key = request.nextUrl.searchParams.get("key")
    if (!key) {
      return NextResponse.json({ error: "Missing key" }, { status: 400 })
    }
    const supabase = await createServerClient()
    const { data, error } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", key)
      .maybeSingle()

    if (error) {
      console.error("Error fetching site setting:", error)
      return NextResponse.json({ error: "Failed to fetch" }, { status: 500 })
    }

    const value = data?.value ?? null
    return NextResponse.json({ key, value })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
