import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"

// PUT: Update patch notes (admin only)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const adminSupabase = createAdminClient()
    const { id } = await params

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

    // Get current patch notes to check if publishing status changed
    const { data: currentPatchNote } = await adminSupabase
      .from("patch_notes")
      .select("is_published, version, content")
      .eq("id", id)
      .single()

    const wasPublished = currentPatchNote?.is_published || false
    const willBePublished = is_published || false
    const oldVersion = currentPatchNote?.version
    const newVersion = version !== undefined ? version : oldVersion

    // Update patch notes
    const updateData: any = {}
    if (version !== undefined) updateData.version = version
    if (content !== undefined) updateData.content = content
    if (is_published !== undefined) updateData.is_published = is_published

    const { data: patchNote, error } = await adminSupabase
      .from("patch_notes")
      .update(updateData)
      .eq("id", id)
      .select()
      .single()

    if (error) {
      console.error("Error updating patch notes:", error)
      return NextResponse.json({ error: "Failed to update patch notes" }, { status: 500 })
    }

    // If patch notes are being published for the first time, create notifications
    if (!wasPublished && willBePublished && patchNote) {
      await createNotificationsForAllUsers(adminSupabase, patchNote.version, patchNote.content, patchNote.id)
    }
    // If patch notes are already published and being edited, update existing notification
    else if (wasPublished && willBePublished && patchNote) {
      await updateExistingNotification(adminSupabase, oldVersion, patchNote.version, patchNote.content)
    }

    return NextResponse.json({ patchNote })
  } catch (error: any) {
    console.error("Error in PUT /api/admin/patch-notes/[id]:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update patch notes" },
      { status: 500 }
    )
  }
}

// DELETE: Delete patch notes (admin only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const adminSupabase = createAdminClient()
    const { id } = await params

    // Check if user is admin
    const { data: profile } = await adminSupabase
      .from("user_profiles")
      .select("is_admin")
      .eq("user_id", userId)
      .single()

    if (!profile?.is_admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    const { error } = await adminSupabase
      .from("patch_notes")
      .delete()
      .eq("id", id)

    if (error) {
      console.error("Error deleting patch notes:", error)
      return NextResponse.json({ error: "Failed to delete patch notes" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error in DELETE /api/admin/patch-notes/[id]:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete patch notes" },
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
    // Store full content in description (will be shown in full notifications page)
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

// Helper function to update existing notification when patch notes are edited
async function updateExistingNotification(
  adminSupabase: any,
  oldVersion: string | undefined,
  newVersion: string,
  content: string
) {
  try {
    // Find notification by old version title pattern
    const titlePattern = oldVersion ? `Patch notes version ${oldVersion} released` : null
    
    if (titlePattern) {
      // First, find the most recent notification matching the pattern
      const { data: existingNotifications } = await adminSupabase
        .from("notifications")
        .select("id")
        .eq("type", "system")
        .eq("title", titlePattern)
        .is("ticket_id", null)
        .order("created_at", { ascending: false })
        .limit(1)

      if (existingNotifications && existingNotifications.length > 0) {
        // Update the most recent matching notification
        const { error: updateError } = await adminSupabase
          .from("notifications")
          .update({
            title: `Patch notes version ${newVersion} released`,
            description: content,
          })
          .eq("id", existingNotifications[0].id)

        if (updateError) {
          console.error("Error updating notification:", updateError)
          // If update fails, create a new notification
          await createNotificationsForAllUsers(adminSupabase, newVersion, content, "")
        } else {
          console.log(`Updated notification for patch notes version: ${oldVersion} -> ${newVersion}`)
        }
      } else {
        // No matching notification found, create new one
        await createNotificationsForAllUsers(adminSupabase, newVersion, content, "")
      }
    } else {
      // If we can't find by old version, create new notification
      await createNotificationsForAllUsers(adminSupabase, newVersion, content, "")
    }
  } catch (error) {
    console.error("Error updating notification:", error)
    // Fallback: create new notification
    await createNotificationsForAllUsers(adminSupabase, newVersion, content, "")
  }
}
