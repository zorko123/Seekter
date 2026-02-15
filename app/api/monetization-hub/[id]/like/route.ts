import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { requireAuthServer } from "@/lib/auth/helpers"

// POST: Like an article
// DELETE: Unlike an article
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const { id } = await params

    // Check if article exists and is published
    const { data: article } = await supabase
      .from("monetization_articles")
      .select("id")
      .eq("id", id)
      .eq("is_published", true)
      .single()

    if (!article) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 })
    }

    // Check if user already liked this article
    const { data: existingLike } = await supabase
      .from("monetization_article_likes")
      .select("id")
      .eq("article_id", id)
      .eq("user_id", userId)
      .single()

    if (existingLike) {
      return NextResponse.json({ error: "Article already liked" }, { status: 400 })
    }

    // Add like
    const { error } = await supabase
      .from("monetization_article_likes")
      .insert({
        article_id: id,
        user_id: userId,
      })

    if (error) {
      console.error("Error liking article:", error)
      return NextResponse.json({ error: "Failed to like article" }, { status: 500 })
    }

    // Get updated like count
    const { count: likeCount } = await supabase
      .from("monetization_article_likes")
      .select("*", { count: "exact", head: true })
      .eq("article_id", id)

    return NextResponse.json({ success: true, likeCount: likeCount || 0, isLiked: true })
  } catch (error: any) {
    console.error("Error in POST /api/monetization-hub/[id]/like:", error)
    return NextResponse.json(
      { error: error.message || "Failed to like article" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const { id } = await params

    // Remove like
    const { error } = await supabase
      .from("monetization_article_likes")
      .delete()
      .eq("article_id", id)
      .eq("user_id", userId)

    if (error) {
      console.error("Error unliking article:", error)
      return NextResponse.json({ error: "Failed to unlike article" }, { status: 500 })
    }

    // Get updated like count
    const { count: likeCount } = await supabase
      .from("monetization_article_likes")
      .select("*", { count: "exact", head: true })
      .eq("article_id", id)

    return NextResponse.json({ success: true, likeCount: likeCount || 0, isLiked: false })
  } catch (error: any) {
    console.error("Error in DELETE /api/monetization-hub/[id]/like:", error)
    return NextResponse.json(
      { error: error.message || "Failed to unlike article" },
      { status: 500 }
    )
  }
}
