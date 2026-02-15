'use client'

import { Button } from '@/components/ui/button'
import ShinyText from '@/components/ui/shiny-text'
import Link from 'next/link'

export default function CallToActionSection() {
  return (
    <section className="bg-background px-4 py-16 sm:px-6">
      <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl border px-6 py-12 md:py-20 lg:py-32">
        {/* Grid lines background with radial fade (like feature cards) */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0 opacity-60 dark:opacity-40 [--color-border:color-mix(in_oklab,var(--color-foreground)_8%,transparent)] dark:[--color-border:color-mix(in_oklab,var(--color-foreground)_12%,transparent)]"
          style={{
            maskImage: 'radial-gradient(ellipse 80% 70% at 50% 50%, black 20%, transparent 70%)',
            WebkitMaskImage: 'radial-gradient(ellipse 80% 70% at 50% 50%, black 20%, transparent 70%)',
          }}
        >
          <div
            className="absolute inset-0 bg-[linear-gradient(to_right,var(--color-border)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-border)_1px,transparent_1px)] bg-[size:24px_24px]"
          />
        </div>
        <div className="relative z-10 text-center">
          <h2 className="text-balance text-3xl font-semibold text-foreground md:text-4xl lg:text-5xl">
            <ShinyText
              text="Stop Guessing. Start Choosing Clients."
              speed={2}
              delay={0}
              color="currentColor"
              shineColor="#ffffff"
              spread={120}
              direction="left"
              className="block"
            />
          </h2>

          <div className="mt-12 flex flex-wrap justify-center gap-4">
            <Button asChild size="lg">
              <Link href="/sign-up">
                <span>Start finding clients</span>
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/contact-us">
                <span>Contact us</span>
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
