import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { getUserProfile } from "@/lib/supabase/queries/user-profiles"

/** POST: Submit Share & Get Rewarded application (post URL required; email from auth or body). */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const postUrl = typeof body.postUrl === "string" ? body.postUrl.trim() : ""
    if (!postUrl) {
      return NextResponse.json(
        { error: "Please provide a link to your post" },
        { status: 400 }
      )
    }

    let email: string
    let userId: string | null = null
    let name: string | null = null

    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user?.email) {
      email = user.email
      userId = user.id
      const profile = await getUserProfile(user.id, supabase)
      name = profile?.name ?? user.user_metadata?.name ?? null
    } else {
      const bodyEmail = typeof body.email === "string" ? body.email.trim() : ""
      if (!bodyEmail) {
        return NextResponse.json(
          { error: "Please sign in or provide your email" },
          { status: 400 }
        )
      }
      email = bodyEmail
    }

    const admin = createAdminClient()
    const { error } = await admin.from("navbar_applications").insert({
      type: "share_and_reward",
      user_id: userId,
      email,
      name,
      post_url: postUrl,
    })

    if (error) {
      console.error("Social share application insert error:", error)
      return NextResponse.json({ error: "Failed to submit application" }, { status: 500 })
    }
    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error("Social share apply error:", err)
    return NextResponse.json(
      { error: err?.message || "Something went wrong" },
      { status: 500 }
    )
  }
}
