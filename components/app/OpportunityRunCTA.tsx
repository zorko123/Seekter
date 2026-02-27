"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"

const defaultHeadline = "Doing outbound seriously?"
const defaultSubtext =
  "Instead of waiting for public runs, you can generate filtered runs by niche + city inside the platform."

interface OpportunityRunCTAProps {
  headline?: string
  subtext?: string
  buttonText?: string
  buttonHref?: string
}

export function OpportunityRunCTA({
  headline = defaultHeadline,
  subtext = defaultSubtext,
  buttonText = "Generate Your Own Run →",
  buttonHref = "/sign-up",
}: OpportunityRunCTAProps) {
  return (
    <section className="bg-background py-16">
      <div className="relative mx-auto max-w-4xl overflow-hidden rounded-3xl border px-6 py-12 md:py-20">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0 opacity-60 dark:opacity-40 [--color-border:color-mix(in_oklab,var(--color-foreground)_8%,transparent)] dark:[--color-border:color-mix(in_oklab,var(--color-foreground)_12%,transparent)]"
          style={{
            maskImage: "radial-gradient(ellipse 80% 70% at 50% 50%, black 20%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(ellipse 80% 70% at 50% 50%, black 20%, transparent 70%)",
          }}
        >
          <div
            className="absolute inset-0 bg-[linear-gradient(to_right,var(--color-border)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-border)_1px,transparent_1px)] bg-[size:24px_24px]"
          />
        </div>
        <div className="relative z-10 text-center">
          <h2 className="text-balance text-3xl font-semibold text-foreground md:text-4xl lg:text-5xl">
            {headline}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-muted-foreground md:text-lg">
            {subtext}
          </p>
          <div className="mt-12">
            <Button asChild size="lg">
              <Link href={buttonHref}>{buttonText}</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
