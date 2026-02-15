import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { requireAuthServer } from "@/lib/auth/helpers"

// GET: Fetch published articles with like counts and user's like status
export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    
    // Get current user (optional - for checking if user liked articles)
    let userId: string | null = null
    try {
      userId = await requireAuthServer()
    } catch {
      // User not authenticated, that's okay - they can still see articles
    }

    // Fetch only published articles
    const { data: articles, error } = await supabase
      .from("monetization_articles")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: false })

    if (error) {
      console.error("Error fetching articles:", error)
      return NextResponse.json({ error: "Failed to fetch articles" }, { status: 500 })
    }

    // Get like counts and user's like status for each article
    const articlesWithLikes = await Promise.all(
      (articles || []).map(async (article) => {
        // Get like count
        const { count: likeCount } = await supabase
          .from("monetization_article_likes")
          .select("*", { count: "exact", head: true })
          .eq("article_id", article.id)

        // Check if current user liked this article
        let isLiked = false
        if (userId) {
          const { data: userLike } = await supabase
            .from("monetization_article_likes")
            .select("id")
            .eq("article_id", article.id)
            .eq("user_id", userId)
            .single()
          
          isLiked = !!userLike
        }

        return {
          ...article,
          likeCount: likeCount || 0,
          isLiked,
        }
      })
    )

    return NextResponse.json({ articles: articlesWithLikes })
  } catch (error: any) {
    console.error("Error in GET /api/monetization-hub:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch articles" },
      { status: 500 }
    )
  }
}
