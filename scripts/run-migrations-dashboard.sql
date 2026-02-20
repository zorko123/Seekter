-- Run this in Supabase Dashboard → SQL Editor (project gyxrimynoaffemanewdj)
-- 1) Creates blog_posts table + RLS
-- 2) Enables RLS on trending_niches_cache so security warnings stop

-- ========== Blog posts ==========
CREATE TABLE IF NOT EXISTS public.blog_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  paragraph text,
  body text NOT NULL DEFAULT '',
  slug text NOT NULL UNIQUE,
  hero_image text,
  meta_title text,
  meta_description text,
  excerpt text,
  published_at timestamptz,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  category text NOT NULL DEFAULT 'Blog',
  tags text[] DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_blog_posts_slug ON public.blog_posts(slug);
CREATE INDEX IF NOT EXISTS idx_blog_posts_status_published ON public.blog_posts(status, published_at DESC);

ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published blog posts" ON public.blog_posts;
CREATE POLICY "Public read published blog posts"
  ON public.blog_posts FOR SELECT
  USING (status = 'published' AND published_at IS NOT NULL AND published_at <= now());

COMMENT ON TABLE public.blog_posts IS 'Blog posts for /blog; body is rich text (HTML from Quill).';

-- ========== RLS for trending_niches_cache (stops Supabase security warning) ==========
ALTER TABLE IF EXISTS public.trending_niches_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read trending_niches_cache" ON public.trending_niches_cache;
CREATE POLICY "Allow public read trending_niches_cache"
  ON public.trending_niches_cache
  FOR SELECT
  USING (true);

COMMENT ON TABLE public.trending_niches_cache IS 'Cached trending niches; RLS enabled with public read. Writes via service_role only.';
