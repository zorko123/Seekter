'use client'

import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { ScrollReveal } from '@/components/scroll-reveal'
import { TextEffect } from '@/components/ui/text-effect'
import { Mail, Phone, Share2, MessageSquare } from 'lucide-react'
import { cn } from '@/lib/utils'

const channelIcons = [
  { icon: Mail, label: 'Email' },
  { icon: Phone, label: 'Phone' },
  { icon: Share2, label: 'Socials' },
  { icon: MessageSquare, label: 'Other' },
]

const statusItems = [
  { label: 'Interested', className: 'bg-orange-500 text-white border-transparent' },
  { label: 'Scheduled', className: 'bg-muted text-muted-foreground border border-border' },
  { label: 'Closed', className: 'bg-muted text-muted-foreground border border-border' },
]

export default function Features11Section() {
  return (
    <section id="solution" className="bg-background py-16 md:py-32">
      <ScrollReveal className="mx-auto max-w-5xl px-6">
        <div className="mx-auto grid gap-2 sm:grid-cols-5">
          {/* Upper left: wider (3 cols), rounded-tl only */}
          <Card className="group overflow-hidden shadow-zinc-950/5 sm:col-span-3 sm:rounded-none sm:rounded-tl-xl dark:bg-transparent">
            <CardHeader>
              <div className="md:p-6">
                <TextEffect as="p" per="word" preset="fade-in-blur" triggerOnView speedSegment={0.4} className="font-medium">
                  Turn Demand Into Smart Leverage
                </TextEffect>
                <p className="mt-3 max-w-sm text-sm text-muted-foreground">
                  Beyond outreach, Seekter shares non-standard ways to monetize leads, from partnerships to productized demand.
                </p>
              </div>
            </CardHeader>
            <div className="relative h-fit pl-6 md:pl-12">
              <div className="overflow-hidden rounded-tl-lg border-l border-t bg-transparent pl-2 pt-2">
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/monetization.webp"
                    alt="Monetization"
                    className="block w-full object-cover object-center"
                  />
                  {/* Fade on left and bottom (Tailark-style) */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 rounded-tl-lg bg-gradient-to-r from-background via-background/20 to-transparent w-1/4"
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-background via-background/30 to-transparent"
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* Upper right: narrower (2 cols), rounded-tr only */}
          <Card className="group overflow-hidden shadow-zinc-950/5 sm:col-span-2 sm:rounded-none sm:rounded-tr-xl dark:bg-transparent">
            <p className="mx-auto max-w-md px-6 pt-6 text-center text-lg font-semibold text-balance sm:text-2xl md:p-6">
              Know What to Say Before You Reach Out
            </p>
            <CardContent className="mt-auto h-fit">
              <div className="relative max-sm:mb-6">
                <div className="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded-r-lg border bg-transparent">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/insights.webp"
                    alt="AI Insights"
                    className="max-h-[320px] w-full object-contain object-center"
                  />
                  {/* Fade from right edge */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 right-0 w-[40%] rounded-r-lg bg-gradient-to-l from-background via-background/40 to-transparent"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Lower left: narrower (2 cols), rounded-bl only */}
          <Card className="group p-6 shadow-zinc-950/5 sm:col-span-2 sm:rounded-none sm:rounded-bl-xl md:p-12 dark:bg-transparent">
            <p className="mx-auto mb-6 max-w-md text-center text-lg font-semibold text-balance sm:text-2xl">
              From Insight to Action, Without Losing Track
            </p>
            <div className="mx-auto flex max-w-sm flex-col items-center gap-5">
              <div className="flex items-center justify-center gap-4">
                {channelIcons.map(({ icon: Icon, label }) => (
                  <div
                    key={label}
                    className="flex flex-col items-center gap-0.5 text-muted-foreground"
                    title={label}
                  >
                    <Icon className="size-4" />
                    <span className="text-[10px]">{label}</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {statusItems.map(({ label, className }) => (
                  <span
                    key={label}
                    className={cn(
                      'rounded-md border px-2.5 py-1 text-xs font-medium',
                      className
                    )}
                  >
                    {label}
                  </span>
                ))}
              </div>
              <div className="mt-2 w-full space-y-2 border-t border-border pt-4 text-center text-xs text-muted-foreground">
                <div className="flex items-center justify-between">
                  <span>Contacted</span>
                  <span>Next follow up</span>
                </div>
                <div className="flex items-center justify-between font-medium text-foreground">
                  <span>Feb 3, 2026</span>
                  <span>Feb 7, 2026</span>
                </div>
              </div>
            </div>
          </Card>

          {/* Lower right: wider (3 cols), rounded-br only */}
          <Card className="group relative overflow-hidden shadow-zinc-950/5 sm:col-span-3 sm:rounded-none sm:rounded-br-xl dark:bg-transparent">
            <CardHeader className="p-6 md:p-12">
              <p className="font-medium">See Where Demand Is Forming Next</p>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                Track what&apos;s trending at every stage of intent: problem discovery, solution evaluation, and hiring decisions.
              </p>
            </CardHeader>
            <CardContent className="relative h-fit px-6 pb-6 md:px-12 md:pb-12">
              <div className="overflow-hidden rounded-lg border bg-muted/30">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/trending.webp"
                  alt="Trending demand"
                  className="block w-full object-cover object-center"
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </ScrollReveal>
    </section>
  )
}
