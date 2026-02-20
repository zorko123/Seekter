import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { isAdmin } from "@/lib/supabase/queries/user-profiles"
import {
  getAdminBlogPostById,
  updateBlogPost,
  deleteBlogPost,
} from "@/lib/supabase/queries/blog-posts"
import type { BlogPostRow } from "@/lib/supabase/queries/blog-posts"

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }
    const { id } = await params
    const admin = createAdminClient()
    const post = await getAdminBlogPostById(id, admin)
    if (!post) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }
    return NextResponse.json({ post })
  } catch (e: any) {
    console.error(e)
    return NextResponse.json({ error: e.message || "Failed to fetch post" }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }
    const { id } = await params
    const body = (await request.json()) as Partial<BlogPostRow>
    const admin = createAdminClient()
    const existing = await getAdminBlogPostById(id, admin)
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }
    const update: Partial<BlogPostRow> = {}
    if (body.title !== undefined) update.title = body.title
    if (body.paragraph !== undefined) update.paragraph = body.paragraph
    if (body.body !== undefined) update.body = body.body
    if (body.slug !== undefined) update.slug = body.slug.trim().toLowerCase().replace(/\s+/g, "-")
    if (body.hero_image !== undefined) update.hero_image = body.hero_image
    if (body.meta_title !== undefined) update.meta_title = body.meta_title
    if (body.meta_description !== undefined) update.meta_description = body.meta_description
    if (body.excerpt !== undefined) update.excerpt = body.excerpt
    if (body.published_at !== undefined) update.published_at = body.published_at
    if (body.status !== undefined) update.status = body.status
    if (body.category !== undefined) update.category = body.category
    if (body.tags !== undefined) update.tags = Array.isArray(body.tags) ? body.tags : []
    const post = await updateBlogPost(id, update, admin)
    return NextResponse.json({ post })
  } catch (e: any) {
    console.error(e)
    return NextResponse.json({ error: e.message || "Failed to update post" }, { status: 500 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const userIsAdmin = await isAdmin(userId, supabase)
    if (!userIsAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }
    const { id } = await params
    const admin = createAdminClient()
    await deleteBlogPost(id, admin)
    return NextResponse.json({ success: true })
  } catch (e: any) {
    console.error(e)
    return NextResponse.json({ error: e.message || "Failed to delete post" }, { status: 500 })
  }
}
