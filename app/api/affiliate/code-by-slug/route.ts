import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"

/**
 * GET /api/affiliate/code-by-slug?slug=xxx
 * Public: returns discount code for an active affiliate by tracking slug.
 * Used when user lands on homepage with ?affiliate=slug so we can set the discount in sessionStorage.
 */
export async function GET(request: NextRequest) {
  try {
    const slug = request.nextUrl.searchParams.get("slug")
    if (!slug || !slug.trim()) {
      return NextResponse.json(
        { error: "Missing slug" },
        { status: 400 }
      )
    }

    const supabase = createAdminClient()
    const { data: affiliate, error } = await supabase
      .from("affiliates")
      .select("discount_code")
      .eq("tracking_slug", slug.trim())
      .eq("is_active", true)
      .maybeSingle()

    if (error) {
      console.error("Error fetching affiliate by slug:", error)
      return NextResponse.json(
        { error: "Not found" },
        { status: 404 }
      )
    }

    if (!affiliate?.discount_code) {
      return NextResponse.json(
        { error: "Affiliate not found or inactive" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      discountCode: affiliate.discount_code,
    })
  } catch (e) {
    console.error("Error in code-by-slug:", e)
    return NextResponse.json(
      { error: "Internal error" },
      { status: 500 }
    )
  }
}
