'use client'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { ScrollReveal } from '@/components/scroll-reveal'
import { TextEffect } from '@/components/ui/text-effect'
import { MapPin, Sparkles, BookmarkPlus, Bell } from 'lucide-react'
import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'

// Served from public/newsection/ (copied from newsection/ by scripts/copy-newsection.js)
const items = [
  {
    id: 'niche',
    title: 'Search by niche and location',
    description:
      'Find businesses in specific industries and cities in seconds, without manual searching.',
    image: '/newsection/niche-location.webp',
    alt: 'Search by niche and location',
    icon: MapPin,
  },
  {
    id: 'ai',
    title: 'AI filters and explains real opportunities',
    description:
      'Seekter analyzes each website and highlights which leads are actually worth your time.',
    image: '/newsection/ai-filter.webp',
    alt: 'AI filters and explains opportunities',
    icon: Sparkles,
  },
  {
    id: 'save',
    title: 'Save leads and move them into outreach',
    description:
      'One click to save prospects and push them straight into your outreach workflow.',
    image: '/newsection/save-leads.webp',
    alt: 'Save leads and move to outreach',
    icon: BookmarkPlus,
  },
  {
    id: 'reminders',
    title: 'Get reminders and close deals',
    description:
      'Track follow-ups, stay consistent, and never forget a lead again.',
    image: '/newsection/outreach-tracker.webp',
    alt: 'Get reminders and close deals',
    icon: Bell,
  },
] as const

type ItemId = (typeof items)[number]['id']

export default function FindBusinessesSection() {
  const [activeItem, setActiveItem] = useState<ItemId>('niche')

  const activeImage = items.find((i) => i.id === activeItem) ?? items[0]

  return (
    <section id="how-it-works" className="bg-background py-16 md:py-32">
      <ScrollReveal className="mx-auto max-w-6xl px-6">
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <div className="mx-auto max-w-5xl text-center lg:mx-0 lg:max-w-none lg:text-left">
              <TextEffect
                as="h2"
                per="word"
                preset="fade-in-blur"
                triggerOnView
                speedSegment={0.4}
                className="text-balance text-3xl font-semibold md:text-4xl"
              >
                Find Businesses by Niche, Location, and Platform
              </TextEffect>
            </div>
            <Accordion
              type="single"
              collapsible
              value={activeItem}
              onValueChange={(value) => value && setActiveItem(value as ItemId)}
              className="mt-8 w-full"
            >
              {items.map((item) => {
                const Icon = item.icon
                return (
                  <AccordionItem key={item.id} value={item.id} className="border-b">
                    <AccordionTrigger className="py-5 text-left text-base font-medium hover:no-underline [&[data-state=open]]:text-foreground">
                      <div className="flex items-center gap-2">
                        <Icon className="size-4 shrink-0 text-muted-foreground" />
                        {item.title}
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <p className="text-muted-foreground text-sm leading-relaxed">
                        {item.description}
                      </p>
                    </AccordionContent>
                  </AccordionItem>
                )
              })}
            </Accordion>
          </div>
          {/* 1060×550 aspect; same bordered container as before */}
          <div className="relative w-full overflow-hidden rounded-xl border bg-muted/30 aspect-[1060/550] max-h-[400px] md:max-h-[500px]">
            {/* Lines background */}
            <div
              aria-hidden
              className="absolute inset-0 z-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:24px_24px] opacity-40 dark:opacity-30"
            />
            <AnimatePresence mode="wait">
              <motion.div
                key={activeImage.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="absolute inset-0 z-10 flex items-center justify-center"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeImage.image}
                  alt={activeImage.alt}
                  className="h-full w-full object-contain"
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </ScrollReveal>
    </section>
  )
}
