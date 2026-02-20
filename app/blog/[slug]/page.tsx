import Link from "next/link"
import { notFound } from "next/navigation"
import { createServerClient } from "@/lib/supabase/server"
import { getBlogPostBySlug } from "@/lib/supabase/queries/blog-posts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Calendar, ChevronRight } from "lucide-react"

interface BlogPostPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: BlogPostPageProps) {
  const { slug } = await params
  const supabase = await createServerClient()
  const post = await getBlogPostBySlug(slug, supabase)
  if (!post) return { title: "Post not found" }
  return {
    title: post.meta_title || post.title,
    description: post.meta_description || post.excerpt || undefined,
    openGraph: post.hero_image
      ? { images: [{ url: post.hero_image, alt: post.title }] }
      : undefined,
  }
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params
  const supabase = await createServerClient()
  const post = await getBlogPostBySlug(slug, supabase)
  if (!post) notFound()

  return (
    <div className="bg-background">
      {/* Hero: same background as page, breadcrumb top-left */}
      <section className="relative overflow-hidden border-b border-border bg-background px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl">
          <nav
            className="mb-6 flex flex-wrap items-center gap-1 text-sm text-muted-foreground"
            aria-label="Breadcrumb"
          >
            <Link href="/" className="hover:text-foreground transition-colors">
              Home
            </Link>
            <ChevronRight className="h-4 w-4 shrink-0" />
            <Link href="/blog" className="hover:text-foreground transition-colors">
              Blog
            </Link>
            <ChevronRight className="h-4 w-4 shrink-0" />
            <span className="truncate text-foreground" aria-current="page">
              {post.title}
            </span>
          </nav>
          <div className="text-center">
          <div className="mb-4 flex justify-center">
            <Badge
              variant="secondary"
              className="rounded-full bg-primary/90 px-3 py-0.5 text-xs font-medium text-primary-foreground backdrop-blur-sm"
            >
              {post.category}
            </Badge>
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">{post.title}</h1>
          {post.paragraph && (
            <p className="mt-4 text-lg text-muted-foreground">{post.paragraph}</p>
          )}
          {post.published_at && (
            <div className="mt-4 flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4" />
              {new Date(post.published_at).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </div>
          )}
          </div>
        </div>
      </section>

      {/* Hero image (optional, with horizontal and top padding) */}
      {post.hero_image && (
        <div className="px-4 pt-6 sm:px-6 sm:pt-8 lg:px-8">
          <div className="mx-auto max-w-5xl">
            <div className="relative aspect-[21/9] w-full overflow-hidden rounded-lg bg-muted">
              <img
                src={post.hero_image}
                alt=""
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      )}

      {/* Rich text body */}
      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <article
          className="blog-body"
          dangerouslySetInnerHTML={{ __html: post.body || "" }}
        />
      </section>

      {/* CTAs - same background as page for consistent theme */}
      <section className="border-t border-border bg-background px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold tracking-tight">Get started with Seekter</h2>
          <p className="mt-2 text-muted-foreground">
            Find leads, qualify opportunities, and grow your pipeline with AI-powered discovery.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
            <Button asChild size="lg">
              <Link href="/sign-up">Start free</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/pricing">View pricing</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
