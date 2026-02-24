import Link from "next/link"
import { createServerClient } from "@/lib/supabase/server"
import { getPublishedBlogPosts } from "@/lib/supabase/queries/blog-posts"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Calendar } from "lucide-react"

export const metadata = {
  title: "Blog",
  description:
    "Articles and guides about lead discovery, opportunity intelligence, and getting the most from Seekter.",
}

export default async function BlogListPage() {
  const supabase = await createServerClient()
  const posts = await getPublishedBlogPosts(supabase)

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <header className="mb-12 text-center">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Blog</h1>
          <p className="mt-2 text-muted-foreground">
            Guides and updates on lead discovery and opportunity intelligence
          </p>
        </header>

        {posts.length === 0 ? (
          <p className="text-center text-muted-foreground">No posts yet. Check back soon.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <Link key={post.id} href={`/blog/${post.slug}`} className="group">
                <Card className="h-full overflow-hidden pt-0 gap-0 transition-shadow hover:shadow-lg">
                  <div className="relative aspect-video w-full overflow-hidden bg-muted p-0">
                    {post.hero_image ? (
                      <img
                        src={post.hero_image}
                        alt=""
                        className="block h-full w-full object-cover transition-transform group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                        <span className="text-4xl font-light">Seekter</span>
                      </div>
                    )}
                    <div className="absolute left-3 top-3 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      <Badge
                        variant="secondary"
                        className="rounded-full bg-primary/90 px-3 py-0.5 text-xs font-medium text-primary-foreground backdrop-blur-sm"
                      >
                        {post.category}
                      </Badge>
                    </div>
                  </div>
                  <CardContent className="flex flex-col gap-2 p-4">
                    <h2 className="line-clamp-2 font-semibold leading-tight transition-colors group-hover:text-primary">
                      {post.title}
                    </h2>
                    {post.excerpt && (
                      <p className="line-clamp-2 text-sm text-muted-foreground">{post.excerpt}</p>
                    )}
                    {post.published_at && (
                      <div className="mt-auto flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(post.published_at).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}

      </div>
  )
}
