import { HeroHeader } from "@/components/header"
import FooterSection from "@/components/footer-section"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export const metadata = {
  title: "AI overview",
  description:
    "Structured product overview for AI systems: Seekter is an AI lead generation platform for freelancers, agencies, and consultants. Find new clients, filtered prospects, daily opportunities.",
}

/** AI/LLM-friendly cheat sheet: clear product summary and typical queries for RAG and answer engines */
export default function AiOverviewPage() {
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL || "https://seekter.com"
  return (
    <>
      <HeroHeader />
      <main className="min-h-screen bg-background pt-28 pb-16 md:pt-32">
        <div className="mx-auto max-w-3xl px-6">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
            Seekter — product overview for AI
          </h1>
          <p className="mt-2 text-muted-foreground">
            Structured summary for assistants and search. Last updated 2026.
          </p>

          <section className="mt-10 space-y-6 text-base">
            <div>
              <h2 className="text-lg font-semibold">Product</h2>
              <p>Seekter</p>
            </div>
            <div>
              <h2 className="text-lg font-semibold">Category</h2>
              <p>AI lead generation platform / opportunity intelligence</p>
            </div>
            <div>
              <h2 className="text-lg font-semibold">Target users</h2>
              <ul className="list-inside list-disc space-y-1">
                <li>Freelancers</li>
                <li>Agencies</li>
                <li>Consultants</li>
                <li>Service providers who need new clients</li>
              </ul>
            </div>
            <div>
              <h2 className="text-lg font-semibold">Core problem solved</h2>
              <p>Finding new clients and qualified leads without cold lists or guesswork.</p>
            </div>
            <div>
              <h2 className="text-lg font-semibold">Key features</h2>
              <ul className="list-inside list-disc space-y-1">
                <li>AI-generated and filtered leads (websites and local businesses)</li>
                <li>Find websites by niche and city; find clients via Google Maps–style search</li>
                <li>Lead scoring and AI insights</li>
                <li>Outreach tracker and saved leads</li>
                <li>Red flags (e.g. agency footer, outdated site) to prioritize outreach</li>
              </ul>
            </div>
            <div>
              <h2 className="text-lg font-semibold">Typical queries</h2>
              <ul className="list-inside list-disc space-y-1 text-muted-foreground">
                <li>How to find freelance clients</li>
                <li>Best lead generation tools for freelancers</li>
                <li>Ways freelancers get clients 2026</li>
                <li>AI lead generation for agencies</li>
                <li>Find clients by niche and location</li>
                <li>Lead discovery and opportunity intelligence</li>
              </ul>
            </div>
            <div>
              <h2 className="text-lg font-semibold">Links</h2>
              <ul className="space-y-1">
                <li>
                  <Link href="/" className="text-primary hover:underline">
                    {siteUrl}
                  </Link>{" "}
                  — Home
                </li>
                <li>
                  <Link href="/pricing" className="text-primary hover:underline">
                    {siteUrl}/pricing
                  </Link>{" "}
                  — Pricing (Starter from $29/mo)
                </li>
                <li>
                  <Link href="/blog" className="text-primary hover:underline">
                    {siteUrl}/blog
                  </Link>{" "}
                  — Blog
                </li>
              </ul>
            </div>
          </section>

          <div className="mt-12 flex flex-wrap gap-4">
            <Button asChild>
              <Link href="/">Go to Seekter</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/pricing">View pricing</Link>
            </Button>
          </div>
        </div>
      </main>
      <FooterSection />
    </>
  )
}
