import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { createServerClient } from "@/lib/supabase/server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"

export async function GET(request: NextRequest) {
  try {
    // Check if user is admin (server-side)
    const userId = await requireAuthServer()
    const supabase = await createServerClient()

    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const adminSupabase = createAdminClient()

    // Get all unique user IDs and emails from rejected_leads
    const { data: rejectedLeads, error: leadsError } = await adminSupabase
      .from("rejected_leads")
      .select("user_id, user_email")
    
    if (leadsError) {
      console.error("Error fetching rejected leads user IDs:", leadsError)
      return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 })
    }

    // Create a map of unique users with their emails from rejected_leads
    // Use a plain object instead of Map to avoid compilation issues
    const userMap: Record<string, { id: string; name: string; email: string }> = {}
    
    if (rejectedLeads && rejectedLeads.length > 0) {
      rejectedLeads.forEach((lead: any) => {
        if (lead.user_id && !userMap[lead.user_id]) {
          userMap[lead.user_id] = {
            id: lead.user_id,
            name: "Unknown", // Will be updated below
            email: lead.user_email || "Unknown",
          }
        }
      })
    }
    
    const userIds = Object.keys(userMap)
    if (userIds.length === 0) {
      return NextResponse.json([])
    }

    // Get user profiles for display names (user_profiles.name)
    const { data: profiles } = await adminSupabase
      .from("user_profiles")
      .select("user_id, name")
      .in("user_id", userIds)

    // Update user names from profiles
    if (profiles && profiles.length > 0) {
      profiles.forEach((profile: any) => {
        const user = userMap[profile.user_id]
        if (user) {
          user.name = profile.name || "Unknown"
        }
      })
    }

    const usersArray = Object.values(userMap)
    console.log(`[Admin Rejected Leads Users API] Returning ${usersArray.length} users`)
    return NextResponse.json(usersArray)
  } catch (error) {
    console.error("Admin rejected leads users API error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
