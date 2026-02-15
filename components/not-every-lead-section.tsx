'use client'

import { ScrollReveal } from '@/components/scroll-reveal'
import { TextEffect } from '@/components/ui/text-effect'
import { Globe, FileText, Mail, Sparkles } from 'lucide-react'

const filters = [
  {
    title: 'URL Filter',
    icon: Globe,
    description: 'Filter by domain, path, or URL rules so you only see relevant prospects.',
  },
  {
    title: 'HTML Filter',
    icon: FileText,
    description: 'Exclude or require specific tech stack, tags, or page structure.',
  },
  {
    title: 'Contact Filter',
    icon: Mail,
    description: 'Only leads with contact info or that meet your outreach criteria.',
  },
  {
    title: 'AI Filter',
    icon: Sparkles,
    description: 'AI scores and filters leads by real buying potential and fit.',
  },
]

export default function NotEveryLeadSection() {
  return (
    <section className="overflow-hidden bg-background py-16 md:py-32">
      <ScrollReveal className="mx-auto max-w-5xl space-y-8 px-6 md:space-y-12">
        <div className="relative z-10 mx-auto max-w-2xl space-y-6 text-center">
          <TextEffect
            as="h2"
            per="word"
            preset="fade-in-blur"
            triggerOnView
            speedSegment={0.4}
            className="text-balance text-3xl font-semibold md:text-4xl"
          >
            Not Every Lead Deserves Your Time
          </TextEffect>
          <p className="text-muted-foreground">
            Seekter verifies businesses, filters out poor fits, and scores leads based on real buying potential.
          </p>
        </div>
        <div className="relative md:-mx-12">
          <div className="[perspective:1400px]">
            <div className="rounded-xl [transform:rotateX(4deg)_skewY(-1deg)]">
              <div className="relative aspect-[88/44] overflow-hidden rounded-xl border border-border bg-muted/30">
                {/* Image: add rejected-leads.webp to public/ or newsection/ (then run npm run dev) */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/rejected-leads.webp"
                  alt="Rejected leads and filters"
                  className="absolute inset-0 z-0 size-full object-cover object-center"
                />
                {/* Fade on left and bottom to match Tailark reference */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 z-10 w-[40%] rounded-xl bg-gradient-to-r from-background via-background/30 to-transparent"
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[20%] rounded-b-xl bg-gradient-to-t from-background via-background/40 to-transparent"
                />
              </div>
            </div>
          </div>
        </div>
        <div className="relative mx-auto grid max-w-4xl grid-cols-2 gap-x-3 gap-y-6 sm:gap-8 lg:grid-cols-4">
          {filters.map((filter) => {
            const Icon = filter.icon
            return (
              <div key={filter.title} className="space-y-2 text-center">
                <div className="flex items-center justify-center gap-2">
                  <Icon className="size-4 shrink-0 text-foreground" />
                  <h3 className="text-sm font-medium">{filter.title}</h3>
                </div>
                <p className="text-muted-foreground text-sm">{filter.description}</p>
              </div>
            )
          })}
        </div>
      </ScrollReveal>
    </section>
  )
}
