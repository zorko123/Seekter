import { createServerClient } from "@/lib/supabase/server"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const supabase = await createServerClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ isAdmin: false }, { status: 401 })
    }

    const userIsAdmin = await isAdmin(user.id, supabase)
    return NextResponse.json({ isAdmin: userIsAdmin })
  } catch (error) {
    console.error("Error checking admin status:", error)
    return NextResponse.json({ isAdmin: false }, { status: 500 })
  }
}
