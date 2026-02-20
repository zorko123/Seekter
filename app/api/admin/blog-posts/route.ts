import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"
import {
  getAdminBlogPosts,
  createBlogPost,
  type BlogPostRow,
} from "@/lib/supabase/queries/blog-posts"

export async function GET() {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }
    const admin = createAdminClient()
    const posts = await getAdminBlogPosts(admin)
    return NextResponse.json({ posts })
  } catch (e: any) {
    console.error(e)
    return NextResponse.json({ error: e.message || "Failed to fetch posts" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }
    const body = await request.json() as Partial<BlogPostRow>
    const {
      title,
      paragraph,
      body: postBody,
      slug,
      hero_image,
      meta_title,
      meta_description,
      excerpt,
      published_at,
      status,
      category,
      tags,
    } = body
    if (!title || !slug) {
      return NextResponse.json({ error: "Title and slug required" }, { status: 400 })
    }
    const admin = createAdminClient()
    const post = await createBlogPost(
      {
        title,
        paragraph: paragraph ?? null,
        body: postBody ?? "",
        slug: slug.trim().toLowerCase().replace(/\s+/g, "-"),
        hero_image: hero_image ?? null,
        meta_title: meta_title ?? null,
        meta_description: meta_description ?? null,
        excerpt: excerpt ?? null,
        published_at: status === "published" && published_at ? published_at : null,
        status: status === "published" ? "published" : "draft",
        category: category ?? "Blog",
        tags: Array.isArray(tags) ? tags : [],
      },
      admin
    )
    return NextResponse.json({ post })
  } catch (e: any) {
    console.error(e)
    return NextResponse.json({ error: e.message || "Failed to create post" }, { status: 500 })
  }
}
