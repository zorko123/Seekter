import Link from "next/link"
import { notFound } from "next/navigation"
import { HeroHeader } from "@/components/header"
import FooterSection from "@/components/footer-section"
import { UrgencySignalCard } from "@/components/app/UrgencySignalCard"
import { LeadsTablePublic } from "@/components/app/LeadsTablePublic"
import { OpportunityRunForm } from "@/components/app/OpportunityRunForm"
import { OpportunityRunCTA } from "@/components/app/OpportunityRunCTA"

export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params
  try {
    const base = process.env.NEXT_PUBLIC_APP_URL || "https://seekter.com"
    const res = await fetch(`${base}/api/leads-page/${encodeURIComponent(slug)}`, {
      cache: "no-store",
    })
    if (!res.ok) return { title: "Opportunity Run" }
    const { page } = await res.json()
    return {
      title: page?.title || "Opportunity Run",
      description: page?.paragraph || undefined,
      robots: { index: false, follow: false },
    }
  } catch {
    return { title: "Opportunity Run", robots: { index: false, follow: false } }
  }
}

export default async function LeadPageBySlug({ params }: PageProps) {
  const { slug } = await params
  let data: { page: { title: string; paragraph: string | null; slug: string; signal: any; is_expired: boolean }; leads: any[] }
  try {
    const base = process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
    const res = await fetch(`${base}/api/leads-page/${encodeURIComponent(slug)}`, {
      cache: "no-store",
    })
    if (!res.ok) notFound()
    data = await res.json()
  } catch {
    notFound()
  }

  const { page, leads } = data
  if (!page) notFound()

  return (
    <>
      <HeroHeader />
      <main className="min-h-screen bg-background pt-36 pb-16 md:pt-40">
        <div className="mx-auto max-w-4xl px-6">
          <div className="text-center mb-10">
            <h1 className="text-3xl font-semibold md:text-4xl">{page.title}</h1>
            {page.paragraph && (
              <p className="mt-2 text-muted-foreground max-w-2xl mx-auto">{page.paragraph}</p>
            )}
          </div>

          {page.is_expired ? (
            <>
              <div className="rounded-lg border bg-muted/30 p-6 mb-8 text-center">
                <h2 className="text-xl font-semibold text-foreground">Access Closed</h2>
                <p className="mt-2 text-muted-foreground">
                  This opportunity run has reached its distribution limit.
                </p>
                <div className="mt-4 mx-auto w-fit text-left text-sm text-muted-foreground">
                  <p className="text-foreground">If you&apos;d like access to the next run:</p>
                  <p className="mt-2 flex gap-2">
                    <span className="w-4 shrink-0 text-left">•</span>
                    <span>Join the notification list below</span>
                  </p>
                  <p className="flex gap-2 mt-1">
                    <span className="w-4 shrink-0 text-left" aria-hidden="true" />
                    <span>or</span>
                  </p>
                  <p className="flex gap-2 mt-1">
                    <span className="w-4 shrink-0 text-left">•</span>
                    <span>
                      <Link href="/sign-up" className="text-primary hover:underline">
                        Generate your own run inside the platform
                      </Link>
                    </span>
                  </p>
                </div>
              </div>
              <div className="mb-12">
                <OpportunityRunForm />
              </div>
              <OpportunityRunCTA />
            </>
          ) : (
            <>
              {page.signal && page.signal.title && (
                <div className="mb-8">
                  <UrgencySignalCard signal={page.signal} />
                </div>
              )}
              <LeadsTablePublic
                leads={leads || []}
                title="Leads"
                description="Leads in this run"
              />
              <div className="mt-12 space-y-12">
                <div>
                  <OpportunityRunForm />
                </div>
                <OpportunityRunCTA />
              </div>
            </>
          )}
        </div>
      </main>
      <FooterSection />
    </>
  )
}
