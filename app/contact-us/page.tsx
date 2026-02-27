import { HeroHeader } from '@/components/header'
import ContactForm from '@/components/contact-form'
import FooterSection from '@/components/footer-section'

export const metadata = {
  title: 'Contact us',
  description: 'Get in touch with Seekter',
}

export default function ContactUsPage() {
  return (
    <>
      <HeroHeader />
      <main className="min-h-screen bg-background pt-32 pb-16 md:pt-36">
        <div className="mx-auto max-w-2xl px-6 text-center">
          <h1 className="text-3xl font-semibold md:text-4xl">
            Contact us
          </h1>
          <p className="mt-2 text-muted-foreground">
            Send us a message and we&apos;ll get back to you as soon as we can.
          </p>
          <div className="mt-14">
            <ContactForm />
          </div>
        </div>
      </main>
      <FooterSection />
    </>
  )
}
