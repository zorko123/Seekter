'use client'

import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { ScrollReveal } from '@/components/scroll-reveal'
import { TextEffect } from '@/components/ui/text-effect'
import { Globe, Users, Sparkles, MessageSquare, Navigation, DollarSign } from 'lucide-react'
import { motion } from 'motion/react'
import { ReactNode } from 'react'

const features: Array<{
  title: string
  description: React.ReactNode
  icon: typeof Globe
}> = [
  {
    title: 'Find Websites',
    description: 'Discover businesses with existing websites that could benefit from redesign or migration',
    icon: Globe,
  },
  {
    title: 'Find Clients',
    description: 'Discover businesses without websites or with weak online presence',
    icon: Users,
  },
  {
    title: 'AI Insights',
    description: 'AI-generated opportunity summaries and personalized outreach talking points',
    icon: Sparkles,
  },
  {
    title: 'Outreach Tracker',
    description: (
      <>
        Track your outreach efforts, contact channels, follow-ups and client outcome
        <br />
      </>
    ),
    icon: MessageSquare,
  },
  {
    title: 'Lead Navigation',
    description: 'Explore lead examples and best practices for finding websites and clients',
    icon: Navigation,
  },
  {
    title: 'Monetization Hub',
    description: 'Discover creative ways to monetize the leads you find from websites and clients',
    icon: DollarSign,
  },
]

const cardVariants = {
  hidden: { opacity: 0, filter: 'blur(8px)', y: 16 },
  visible: {
    opacity: 1,
    filter: 'blur(0px)',
    y: 0,
    transition: { type: 'spring' as const, bounce: 0.3, duration: 0.6 },
  },
}

export default function FeaturesSection() {
  return (
    <section id="features" className="bg-background py-16 md:py-32">
      <ScrollReveal className="@container mx-auto max-w-5xl px-6">
        <div className="text-center">
          <TextEffect
            as="h2"
            per="word"
            preset="fade-in-blur"
            triggerOnView
            speedSegment={0.4}
            className="text-balance text-3xl font-semibold md:text-4xl"
          >
            Everything you need to turn discovery into deals
          </TextEffect>
        </div>
        <motion.div
          className="mx-auto mt-8 grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 md:mt-16"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-40px', amount: 0.2 }}
          variants={{ visible: { transition: { staggerChildren: 0.06, delayChildren: 0.15 } } }}
        >
          {features.map((feature, index) => (
            <motion.div key={feature.title} variants={cardVariants}>
            <Card className="group bg-transparent shadow-zinc-950/5">
              <CardHeader className="pb-3 text-center">
                <CardDecorator>
                  <feature.icon
                    className="size-6"
                    aria-hidden
                  />
                </CardDecorator>
                <h3 className="mt-6 font-medium">{feature.title}</h3>
              </CardHeader>
              <CardContent className="text-center">
                <p className="text-sm">
                  {typeof feature.description === 'string'
                    ? feature.description
                    : feature.description}
                </p>
              </CardContent>
            </Card>
            </motion.div>
          ))}
        </motion.div>
      </ScrollReveal>
    </section>
  )
}

const CardDecorator = ({ children }: { children: ReactNode }) => (
  <div className="mask-radial-from-40% mask-radial-to-60% relative mx-auto size-36 duration-200 [--color-border:color-mix(in_oklab,var(--color-zinc-950)10%,transparent)] group-hover:[--color-border:color-mix(in_oklab,var(--color-zinc-950)20%,transparent)] dark:[--color-border:color-mix(in_oklab,var(--color-white)15%,transparent)] dark:group-hover:[--color-border:color-mix(in_oklab,var(--color-white)20%,transparent)]">
    <div
      aria-hidden
      className="absolute inset-0 bg-[linear-gradient(to_right,var(--color-border)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-border)_1px,transparent_1px)] bg-[size:24px_24px] dark:opacity-50"
    />
    <div className="bg-background absolute inset-0 m-auto flex size-12 items-center justify-center border-l border-t">{children}</div>
  </div>
)
