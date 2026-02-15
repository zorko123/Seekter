import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"

// GET: Fetch all patch notes (admin only)
export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const adminSupabase = createAdminClient()

    // Check if user is admin
    const { data: profile } = await adminSupabase
      .from("user_profiles")
      .select("is_admin")
      .eq("user_id", userId)
      .single()

    if (!profile?.is_admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    // Fetch all patch notes
    const { data: patchNotes, error } = await adminSupabase
      .from("patch_notes")
      .select("*")
      .order("created_at", { ascending: false })

    if (error) {
      console.error("Error fetching patch notes:", error)
      return NextResponse.json({ error: "Failed to fetch patch notes" }, { status: 500 })
    }

    return NextResponse.json({ patchNotes: patchNotes || [] })
  } catch (error: any) {
    console.error("Error in GET /api/admin/patch-notes:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch patch notes" },
      { status: 500 }
    )
  }
}

// POST: Create new patch notes (admin only)
export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const adminSupabase = createAdminClient()

    // Check if user is admin
    const { data: profile } = await adminSupabase
      .from("user_profiles")
      .select("is_admin")
      .eq("user_id", userId)
      .single()

    if (!profile?.is_admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    const body = await request.json()
    const { version, content, is_published } = body

    if (!version || !content) {
      return NextResponse.json(
        { error: "Missing required fields: version and content" },
        { status: 400 }
      )
    }

    // Create patch notes
    const { data: patchNote, error } = await adminSupabase
      .from("patch_notes")
      .insert({
        version,
        content,
        is_published: is_published || false,
        created_by: userId,
      })
      .select()
      .single()

    if (error) {
      console.error("Error creating patch notes:", error)
      return NextResponse.json({ error: "Failed to create patch notes" }, { status: 500 })
    }

    // If patch notes are published, create notifications for all users
    if (is_published && patchNote) {
      await createNotificationsForAllUsers(adminSupabase, patchNote.version, patchNote.content, patchNote.id)
    }

    return NextResponse.json({ patchNote })
  } catch (error: any) {
    console.error("Error in POST /api/admin/patch-notes:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create patch notes" },
      { status: 500 }
    )
  }
}

// Helper function to create notifications for all users when patch notes are published
async function createNotificationsForAllUsers(
  adminSupabase: any,
  version: string,
  content: string,
  patchNoteId: string
) {
  try {
    // Create a preview (first 150 characters) for dropdown display
    const preview = content.length > 150 ? content.substring(0, 150) + "..." : content

    // Store full content in description (will be shown in full notifications page)
    // Store preview in title/description format
    const { error: insertError } = await adminSupabase
      .from("notifications")
      .insert({
        type: "system",
        title: `Patch notes version ${version} released`,
        description: content, // Store full content - dropdown will truncate, full page will show all
        read: false,
        ticket_id: null,
      })

    if (insertError) {
      console.error("Error creating notification:", insertError)
    } else {
      console.log(`Created system notification for patch notes version: ${version}`)
    }
  } catch (error) {
    console.error("Error creating notifications:", error)
  }
}
