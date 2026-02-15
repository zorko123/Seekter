'use client'

import { ScrollReveal } from '@/components/scroll-reveal'
import { TextEffect } from '@/components/ui/text-effect'
import { Search, Sparkles, TrendingUp, Building2, Target, Send } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function IntegrationsSection() {
  return (
    <section className="relative z-0 bg-background">
      <div className="bg-background py-24 md:py-32">
        <ScrollReveal className="mx-auto max-w-5xl px-6">
          <div className="relative mx-auto w-fit">
            <div
              role="presentation"
              className="bg-radial to-background absolute inset-0 z-10 from-transparent to-75%"
            />
            <div className="mx-auto mb-2 flex w-fit justify-center gap-2">
              <IntegrationCard>
                <Search className="size-8 text-foreground" />
              </IntegrationCard>
              <IntegrationCard>
                <TrendingUp className="size-8 text-foreground" />
              </IntegrationCard>
            </div>
            <div className="mx-auto my-2 flex w-fit justify-center gap-2">
              <IntegrationCard>
                <Sparkles className="size-8 text-foreground" aria-hidden />
              </IntegrationCard>
              <IntegrationCard
                borderClassName="shadow-black-950/10 shadow-xl border-black/25 dark:border-white/25"
                className="dark:bg-white/10"
              >
                <img
                  src="/Seekter-logo.svg"
                  alt="Seekter"
                  width={32}
                  height={32}
                  className="object-contain"
                />
              </IntegrationCard>
              <IntegrationCard>
                <Target className="size-8 text-foreground" />
              </IntegrationCard>
            </div>
            <div className="mx-auto flex w-fit justify-center gap-2">
              <IntegrationCard>
                <Building2 className="size-8 text-foreground" />
              </IntegrationCard>
              <IntegrationCard>
                <Send className="size-8 text-foreground" />
              </IntegrationCard>
            </div>
          </div>
          <div className="mx-auto mt-6 max-w-2xl space-y-6 text-center">
            <TextEffect
              as="h2"
              per="line"
              preset="fade-in-blur"
              triggerOnView
              speedSegment={0.4}
              className="text-balance text-3xl font-semibold md:text-4xl"
            >
              {`Most Lead Tools Give You Lists.\nSeekter Gives You Signals.`}
            </TextEffect>
            <p className="text-muted-foreground">
              Businesses do not wake up ready to buy. Demand forms in patterns. Seekter tracks those patterns so you reach companies when timing, need, and fit align.
            </p>
          </div>
        </ScrollReveal>
      </div>
    </section>
  )
}

const IntegrationCard = ({
  children,
  className,
  borderClassName,
}: {
  children: React.ReactNode
  className?: string
  borderClassName?: string
}) => {
  return (
    <div className={cn('bg-background relative flex size-20 rounded-xl dark:bg-transparent', className)}>
      <div
        role="presentation"
        className={cn('absolute inset-0 rounded-xl border border-black/20 dark:border-white/25', borderClassName)}
      />
      <div className="relative z-20 m-auto size-fit *:size-8 flex items-center justify-center [&>img]:size-8">
        {children}
      </div>
    </div>
  )
}
