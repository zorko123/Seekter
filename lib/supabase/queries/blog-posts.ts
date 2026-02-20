import type { SupabaseClient } from "@supabase/supabase-js"

export interface BlogPostRow {
  id: string
  title: string
  paragraph: string | null
  body: string
  slug: string
  hero_image: string | null
  meta_title: string | null
  meta_description: string | null
  excerpt: string | null
  published_at: string | null
  status: string
  category: string
  tags: string[]
  created_at: string
  updated_at: string
}

export async function getPublishedBlogPosts(client: SupabaseClient) {
  const { data, error } = await client
    .from("blog_posts")
    .select("id, title, excerpt, slug, hero_image, category, published_at")
    .eq("status", "published")
    .not("published_at", "is", null)
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
  if (error) throw error
  return (data || []) as Pick<
    BlogPostRow,
    "id" | "title" | "excerpt" | "slug" | "hero_image" | "category" | "published_at"
  >[]
}

export async function getBlogPostBySlug(slug: string, client: SupabaseClient) {
  const { data, error } = await client
    .from("blog_posts")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .not("published_at", "is", null)
    .lte("published_at", new Date().toISOString())
    .single()
  if (error) return null
  return data as BlogPostRow
}

export async function getAdminBlogPosts(client: SupabaseClient) {
  const { data, error } = await client
    .from("blog_posts")
    .select("*")
    .order("updated_at", { ascending: false })
  if (error) throw error
  return (data || []) as BlogPostRow[]
}

export async function getAdminBlogPostById(id: string, client: SupabaseClient) {
  const { data, error } = await client.from("blog_posts").select("*").eq("id", id).single()
  if (error) return null
  return data as BlogPostRow
}

export async function createBlogPost(
  post: Omit<BlogPostRow, "id" | "created_at" | "updated_at"> & { updated_at?: string },
  client: SupabaseClient
) {
  const { data, error } = await client
    .from("blog_posts")
    .insert({
      ...post,
      updated_at: new Date().toISOString(),
    })
    .select()
    .single()
  if (error) throw error
  return data as BlogPostRow
}

export async function updateBlogPost(
  id: string,
  post: Partial<Omit<BlogPostRow, "id" | "created_at">>,
  client: SupabaseClient
) {
  const { data, error } = await client
    .from("blog_posts")
    .update({ ...post, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single()
  if (error) throw error
  return data as BlogPostRow
}

export async function deleteBlogPost(id: string, client: SupabaseClient) {
  const { error } = await client.from("blog_posts").delete().eq("id", id)
  if (error) throw error
}
