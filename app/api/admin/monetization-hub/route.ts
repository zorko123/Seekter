import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"

// GET: Fetch all articles (admin only)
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

    // Fetch all articles (both published and unpublished for admin)
    const { data: articles, error } = await adminSupabase
      .from("monetization_articles")
      .select("*")
      .order("created_at", { ascending: false })

    if (error) {
      console.error("Error fetching articles:", error)
      return NextResponse.json({ error: "Failed to fetch articles" }, { status: 500 })
    }

    return NextResponse.json({ articles: articles || [] })
  } catch (error: any) {
    console.error("Error in GET /api/admin/monetization-hub:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch articles" },
      { status: 500 }
    )
  }
}

// POST: Create new article (admin only)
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
    const { title, idea_score, first_revenue, revenue_potential, content, is_published } = body

    if (!title || !idea_score || !first_revenue || !revenue_potential || !content) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    // Create article
    const { data: article, error } = await adminSupabase
      .from("monetization_articles")
      .insert({
        title,
        idea_score,
        first_revenue,
        revenue_potential,
        content,
        is_published: is_published || false,
        created_by: userId,
      })
      .select()
      .single()

    if (error) {
      console.error("Error creating article:", error)
      return NextResponse.json({ error: "Failed to create article" }, { status: 500 })
    }

    // If article is published, create notifications for all users
    if (is_published && article) {
      await createNotificationsForAllUsers(adminSupabase, article.title, article.id)
    }

    return NextResponse.json({ article })
  } catch (error: any) {
    console.error("Error in POST /api/admin/monetization-hub:", error)
    return NextResponse.json(
      { error: error.message || "Failed to create article" },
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
