import { HeroHeader } from '@/components/header'
import FooterSection from '@/components/footer-section'
import Link from 'next/link'

export const metadata = {
  title: 'Affiliate Terms and Conditions',
  description: 'Seekter affiliate program terms and conditions',
}

export default function AffiliateTermsPage() {
  return (
    <>
      <HeroHeader />
      <main className="min-h-screen bg-background pt-24 pb-16">
        <div className="mx-auto max-w-3xl px-6">
          <Link
            href="/affiliate"
            className="text-muted-foreground hover:text-foreground text-sm"
          >
            ← Back to Affiliate application
          </Link>
          <h1 className="mt-6 text-3xl font-semibold md:text-4xl">
            Affiliate Terms and Conditions
          </h1>
          <p className="mt-2 text-muted-foreground text-sm">
            Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
          <div className="prose prose-neutral dark:prose-invert mt-10 space-y-8 text-sm">
            <section>
              <h2 className="text-lg font-semibold">1. Program Overview</h2>
              <p className="text-muted-foreground mt-2">
                The Seekter Affiliate Program (“Program”) allows approved affiliates to refer new customers to Seekter’s lead discovery and opportunity intelligence platform. By applying or participating, you agree to these Terms and Conditions.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold">2. Eligibility</h2>
              <p className="text-muted-foreground mt-2">
                You must be at least 18 years old and have the authority to enter into this agreement. We reserve the right to approve or reject any application at our discretion. Approval does not guarantee ongoing participation; we may suspend or terminate affiliates who violate these terms or who promote Seekter in a misleading, spammy, or otherwise inappropriate manner.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold">3. Commission and Payouts</h2>
              <p className="text-muted-foreground mt-2">
                Commission rates, tiers, and payout schedules are set by Seekter and may be communicated separately upon approval. Unless otherwise stated, commissions are earned only on qualifying paid subscriptions generated through your unique referral link or code. We may set a minimum payout threshold and pay via the method we designate (e.g., PayPal, bank transfer). You are responsible for any taxes on commission income.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold">4. Referral Tracking and Attribution</h2>
              <p className="text-muted-foreground mt-2">
                Referrals are tracked via links and/or discount codes we provide. Commission is attributed only when a new customer signs up and pays through your link or code. We are not responsible for lost attribution due to cookie blocking, multiple devices, or incorrect use of links or codes. Fraudulent or self-referrals are prohibited and will result in forfeiture of commission and removal from the Program.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold">5. Marketing and Conduct</h2>
              <p className="text-muted-foreground mt-2">
                You may promote Seekter in a truthful, professional manner. You must not: (a) make false or misleading claims about Seekter or its services, (b) use spam, unsolicited messages, or deceptive advertising, (c) bid on or use Seekter’s brand terms in paid search without prior written approval, (d) imply that you are officially affiliated with or endorsed by Seekter beyond your status as an affiliate, or (e) use referral links on coupon or deal sites unless we explicitly allow it. We may request changes to your marketing materials at any time.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold">6. Intellectual Property</h2>
              <p className="text-muted-foreground mt-2">
                We may provide logos, creatives, and other assets for use only in connection with the Program. You do not acquire any ownership rights. You must not modify our branding or use it in a way that could harm our reputation. All use must comply with any brand guidelines we provide.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold">7. Modifications and Termination</h2>
              <p className="text-muted-foreground mt-2">
                We may change these Terms, commission rates, or the Program at any time. Continued participation after changes constitutes acceptance. Either party may terminate the affiliate relationship at any time, with or without cause. Upon termination, you must stop using referral links and our branding; you may receive commission for referrals that qualified before termination, at our discretion.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold">8. Disclaimer and Limitation of Liability</h2>
              <p className="text-muted-foreground mt-2">
                The Program is provided “as is.” We do not guarantee any level of commission or continued availability. To the fullest extent permitted by law, Seekter shall not be liable for any indirect, incidental, or consequential damages arising from your participation in the Program. Our total liability shall not exceed the total commissions paid or payable to you in the twelve (12) months preceding the claim.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold">9. General</h2>
              <p className="text-muted-foreground mt-2">
                These Terms constitute the entire agreement regarding the Program. No waiver of any term is effective unless in writing. If any provision is held invalid, the remainder remains in effect. Our failure to enforce any right does not waive that right. These Terms are governed by the laws of the jurisdiction in which Seekter operates, without regard to conflict of law principles.
              </p>
            </section>

            <p className="text-muted-foreground pt-4">
              Questions? Contact us at{' '}
              <Link href="/contact-us" className="text-primary underline underline-offset-2">
                Contact us
              </Link>
              .
            </p>
          </div>
        </div>
      </main>
      <FooterSection />
    </>
  )
}
