import { HeroHeader } from "@/components/header"
import FooterSection from "@/components/footer-section"

export const metadata = {
  title: "Opportunity Runs",
  description: "Free lead runs from Seekter",
  robots: { index: false, follow: false },
}

export default function LeadsIndexPage() {
  return (
    <>
      <HeroHeader />
      <main className="min-h-screen bg-background pt-32 pb-16 md:pt-36">
        <div className="mx-auto max-w-2xl px-6 text-center">
          <h1 className="text-3xl font-semibold md:text-4xl">Opportunity Runs</h1>
          <p className="mt-2 text-muted-foreground">
            Public lead runs are shared via direct links. If you received a link, use it to view that run.
          </p>
        </div>
      </main>
      <FooterSection />
    </>
  )
}
