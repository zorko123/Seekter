/**
 * One-off script to fetch SerpApi Trending Now (Business + Technology) and fill trending_niches_cache.
 * Run once per month to stay within 250 free SerpApi searches.
 * Usage: node scripts/refresh-trending-niches.mjs
 * Requires: .env.local with SERPAPI_API_KEY, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 */
import { createClient } from "@supabase/supabase-js"
import { readFileSync, existsSync } from "fs"
import { resolve } from "path"

function loadEnvLocal() {
  const path = resolve(process.cwd(), ".env.local")
  if (!existsSync(path)) {
    console.warn(".env.local not found, using process.env")
    return
  }
  const content = readFileSync(path, "utf8")
  for (const line of content.split("\n")) {
    const m = line.match(/^([^#=]+)=(.*)$/)
    if (!m) continue
    const key = m[1].trim()
    let val = m[2].trim()
    if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1)
    if (val.startsWith("'") && val.endsWith("'")) val = val.slice(1, -1)
    process.env[key] = val
  }
}

loadEnvLocal()

const SERPAPI_BASE = "https://serpapi.com/search"
const ALLOWED_CATEGORY_IDS = [3, 18] // 3 = Business and Finance, 18 = Technology
const GEO = "US"
const HOURS = 168
const MAX_NICHES = 9

async function main() {
  const apiKey = process.env.SERPAPI_API_KEY
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!apiKey) {
    console.error("Missing SERPAPI_API_KEY in .env.local")
    process.exit(1)
  }
  if (!supabaseUrl || !supabaseKey) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local")
    process.exit(1)
  }

  const supabase = createClient(supabaseUrl, supabaseKey)
  const allTrends = []

  for (const categoryId of ALLOWED_CATEGORY_IDS) {
    const params = new URLSearchParams({
      engine: "google_trends_trending_now",
      api_key: apiKey,
      geo: GEO,
      hours: String(HOURS),
      category_id: String(categoryId),
      hl: "en",
    })
    const url = `${SERPAPI_BASE}?${params.toString()}`
    console.log("Fetching SerpApi category", categoryId === 3 ? "Business & Finance" : "Technology", "...")
    const res = await fetch(url)
    if (!res.ok) {
      console.error("SerpApi error:", res.status, await res.text())
      continue
    }
    const data = await res.json()
    const list = data.trending_searches ?? []
    const categoryName = categoryId === 3 ? "Business & Finance" : "Technology"
    for (const item of list) {
      const query = (item.query ?? "").trim()
      if (!query) continue
      const searchVolume = typeof item.search_volume === "number" ? item.search_volume : 0
      allTrends.push({ query, search_volume: searchVolume, category_name: categoryName })
    }
  }

  const seen = new Set()
  const merged = allTrends
    .filter((t) => {
      const key = t.query.toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => b.search_volume - a.search_volume)
    .slice(0, MAX_NICHES)

  const now = new Date().toISOString()
  await supabase.from("trending_niches_cache").delete().gte("sort_order", 0)
  if (merged.length > 0) {
    const rows = merged.map((t, i) => ({
      niche: t.query,
      monthly_searches: t.search_volume,
      source: "website",
      category_name: t.category_name,
      sort_order: i,
      updated_at: now,
    }))
    const { error } = await supabase.from("trending_niches_cache").insert(rows)
    if (error) {
      console.error("Supabase insert error:", error)
      process.exit(1)
    }
  }
  console.log("Done. Cached", merged.length, "trending niches (Business & Technology).")
  merged.forEach((t, i) => console.log(`  ${i + 1}. ${t.query} (${t.search_volume} searches)`))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
