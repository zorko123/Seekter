import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()

    const { type, subject, description } = body

    if (!type || !subject || !description) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    if (!["general", "help", "bug"].includes(type)) {
      return NextResponse.json(
        { error: "Invalid ticket type" },
        { status: 400 }
      )
    }

    const { data, error } = await supabase
      .from("tickets")
      .insert({
        user_id: userId,
        type,
        subject,
        description,
        status: "open",
      })
      .select()
      .single()

    if (error) {
      console.error("Error creating ticket:", error)
      // Check if table doesn't exist
      if (error.message?.includes("relation") && error.message?.includes("does not exist")) {
        return NextResponse.json(
          { 
            error: "Database table 'tickets' does not exist. Please run the migration.",
            migrationInstructions: "Go to Supabase Dashboard > SQL Editor and run: supabase/migrations/20250111_add_tickets_and_notifications.sql"
          },
          { status: 500 }
        )
      }
      return NextResponse.json(
        { error: "Failed to create ticket: " + error.message },
        { status: 500 }
      )
    }

    return NextResponse.json({ ticket: data })
  } catch (error: any) {
    console.error("Ticket creation error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create ticket" },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()

    // Check if user is admin
    const { data: profile } = await supabase
      .from("user_profiles")
      .select("is_admin")
      .eq("user_id", userId)
      .single()

    if (!profile?.is_admin) {
      // Regular users can only see their own tickets
      const { data, error } = await supabase
        .from("tickets")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })

      if (error) {
        // Check if table doesn't exist
        if (error.message?.includes("relation") && error.message?.includes("does not exist")) {
          return NextResponse.json(
            { 
              error: "Database table 'tickets' does not exist. Please run the migration.",
              migrationInstructions: "Go to Supabase Dashboard > SQL Editor and run: supabase/migrations/20250111_add_tickets_and_notifications.sql"
            },
            { status: 500 }
          )
        }
        throw error
      }

      return NextResponse.json({ tickets: data || [] })
    }

    // Admins can see all tickets with user info
    const { data: ticketsData, error } = await supabase
      .from("tickets")
      .select("*")
      .order("created_at", { ascending: false })

    if (error) {
      // Check if table doesn't exist
      if (error.message?.includes("relation") && error.message?.includes("does not exist")) {
        return NextResponse.json(
          { 
            error: "Database table 'tickets' does not exist. Please run the migration.",
            migrationInstructions: "Go to Supabase Dashboard > SQL Editor and run: supabase/migrations/20250111_add_tickets_and_notifications.sql"
          },
          { status: 500 }
        )
      }
      throw error
    }

    // Get user profiles for all unique user IDs
    const userIds = [...new Set((ticketsData || []).map((t: any) => t.user_id))]
    const { data: profilesData } = await supabase
      .from("user_profiles")
      .select("user_id, name")
      .in("user_id", userIds)

    // Create a map of user_id to profile
    const profilesMap = new Map(
      (profilesData || []).map((p: any) => [p.user_id, p])
    )

    // Get all auth users to map emails using admin client
    let authUsersMap = new Map()
    try {
      const adminClient = createAdminClient()
      const { data: { users: authUsers }, error: authError } = await adminClient.auth.admin.listUsers()
      if (!authError && authUsers) {
        authUsersMap = new Map(authUsers.map((u: any) => [u.id, u]))
      }
    } catch (error) {
      console.error("Error fetching auth users for tickets:", error)
    }

    // Map tickets with user info
    const tickets = (ticketsData || []).map((ticket: any) => {
      const profile = profilesMap.get(ticket.user_id)
      const authUser = authUsersMap.get(ticket.user_id)
      
      // Get name from profile first, then from auth user metadata
      const nameFromProfile = profile?.name
      const nameFromMetadata = authUser?.user_metadata?.name
      const nameFromRawMetadata = (authUser as any)?.raw_user_meta_data?.name
      const userName = nameFromProfile || nameFromMetadata || nameFromRawMetadata || null
      
      // Ensure dates are properly formatted
      let createdAt = ticket.created_at || ticket.createdAt
      let updatedAt = ticket.updated_at || ticket.updatedAt
      
      // If dates are strings, ensure they're valid ISO strings
      if (createdAt && typeof createdAt === 'string') {
        const date = new Date(createdAt)
        if (isNaN(date.getTime())) {
          createdAt = new Date().toISOString()
        } else {
          createdAt = date.toISOString()
        }
      } else if (!createdAt) {
        createdAt = new Date().toISOString()
      }
      
      if (updatedAt && typeof updatedAt === 'string') {
        const date = new Date(updatedAt)
        if (isNaN(date.getTime())) {
          updatedAt = createdAt
        } else {
          updatedAt = date.toISOString()
        }
      } else if (!updatedAt) {
        updatedAt = createdAt
      }
      
      return {
        id: ticket.id,
        userId: ticket.user_id,
        type: ticket.type,
        subject: ticket.subject,
        description: ticket.description,
        status: ticket.status,
        createdAt: createdAt,
        updatedAt: updatedAt,
        userEmail: authUser?.email || (authUser?.email_confirmed_at ? authUser?.email : null),
        userName: userName,
      }
    })

    return NextResponse.json({ tickets })
  } catch (error: any) {
    console.error("Error fetching tickets:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch tickets" },
      { status: 500 }
    )
  }
}
