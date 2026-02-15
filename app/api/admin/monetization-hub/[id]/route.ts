import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"

// PUT: Update article (admin only)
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
    const { title, idea_score, first_revenue, revenue_potential, content, is_published } = body

    // Get current article to check if publishing status changed
    const { data: currentArticle } = await adminSupabase
      .from("monetization_articles")
      .select("is_published, title")
      .eq("id", id)
      .single()

    const wasPublished = currentArticle?.is_published || false
    const willBePublished = is_published || false

    // Update article
    const updateData: any = {}
    if (title !== undefined) updateData.title = title
    if (idea_score !== undefined) updateData.idea_score = idea_score
    if (first_revenue !== undefined) updateData.first_revenue = first_revenue
    if (revenue_potential !== undefined) updateData.revenue_potential = revenue_potential
    if (content !== undefined) updateData.content = content
    if (is_published !== undefined) updateData.is_published = is_published

    const { data: article, error } = await adminSupabase
      .from("monetization_articles")
      .update(updateData)
      .eq("id", id)
      .select()
      .single()

    if (error) {
      console.error("Error updating article:", error)
      return NextResponse.json({ error: "Failed to update article" }, { status: 500 })
    }

    // If article is being published for the first time, create notifications
    if (!wasPublished && willBePublished && article) {
      await createNotificationsForAllUsers(adminSupabase, article.title, article.id)
    }

    return NextResponse.json({ article })
  } catch (error: any) {
    console.error("Error in PUT /api/admin/monetization-hub/[id]:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update article" },
      { status: 500 }
    )
  }
}

// DELETE: Delete article (admin only)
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
      .from("monetization_articles")
      .delete()
      .eq("id", id)

    if (error) {
      console.error("Error deleting article:", error)
      return NextResponse.json({ error: "Failed to delete article" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error in DELETE /api/admin/monetization-hub/[id]:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete article" },
      { status: 500 }
    )
  }
}

// Helper function to create notifications for all users when article is published
async function createNotificationsForAllUsers(
  adminSupabase: any,
  articleTitle: string,
  articleId: string
) {
  try {
    // Create a single monetization notification (notifications are global, not user-specific)
    // The description will include the article title and link info
    const { error: insertError } = await adminSupabase
      .from("notifications")
      .insert({
        type: "monetization",
        title: "New Monetization Hub Article",
        description: `${articleTitle} - Check out the new monetization strategy in the Monetization Hub!`,
        read: false,
        ticket_id: null, // Monetization notifications don't have ticket_id
      })

    if (insertError) {
      console.error("Error creating notification:", insertError)
    } else {
      console.log(`Created system notification for new article: ${articleTitle}`)
    }
  } catch (error) {
    console.error("Error creating notifications:", error)
  }
}
