import type { MetadataRoute } from "next"
import { createServerClient } from "@/lib/supabase/server"
import { getPublishedBlogPosts } from "@/lib/supabase/queries/blog-posts"

const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://seekter.com"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = await createServerClient()
  const posts = await getPublishedBlogPosts(supabase).catch(() => [])

  const blogUrls: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: post.published_at ? new Date(post.published_at) : new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }))

  return [
    { url: baseUrl, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/blog`, lastModified: new Date(), changeFrequency: "daily", priority: 0.9 },
    ...blogUrls,
  ]
}
