import { HeroHeader } from '@/components/header'
import AffiliateForm from '@/components/affiliate-form'
import FooterSection from '@/components/footer-section'

export const metadata = {
  title: 'Affiliate Program',
  description: 'Apply to become a Seekter affiliate partner',
}

export default function AffiliatePage() {
  return (
    <>
      <HeroHeader />
      <main className="min-h-screen bg-background pt-32 pb-16 md:pt-36">
        <div className="mx-auto max-w-2xl px-6 text-center">
          <h1 className="text-3xl font-semibold md:text-4xl">
            Affiliate Program
          </h1>
          <p className="mt-2 text-muted-foreground">
            Apply to partner with us and earn commission by promoting Seekter.
          </p>
          <div className="mt-14">
            <AffiliateForm />
          </div>
        </div>
      </main>
      <FooterSection />
    </>
  )
}
