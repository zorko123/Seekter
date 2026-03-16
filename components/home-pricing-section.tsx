'use client'

import { useState } from 'react'
import Link from 'next/link'
import { PLANS, type PlanId, type BillingInterval } from '@/lib/subscription/plans'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollReveal } from '@/components/scroll-reveal'
import { TextEffect } from '@/components/ui/text-effect'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function HomePricingSection() {
  const [billingInterval, setBillingInterval] = useState<BillingInterval>('monthly')

  return (
    <section id="pricing" className="bg-background py-16 md:py-32">
      <ScrollReveal className="mx-auto max-w-7xl px-6">
        <TextEffect
          as="h2"
          per="word"
          preset="fade-in-blur"
          triggerOnView
          speedSegment={0.4}
          className="text-balance text-center text-3xl font-semibold md:text-4xl"
        >
          Built to Pay for Itself
        </TextEffect>

        <div className="mt-14 flex flex-wrap items-center justify-center gap-4 md:mt-16">
          <span className={cn('text-sm', billingInterval === 'monthly' && 'font-semibold')}>
            Monthly
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setBillingInterval(billingInterval === 'monthly' ? 'yearly' : 'monthly')}
            className="relative h-7 w-14"
          >
            <span
              className={cn(
                'absolute left-1 top-1 h-5 w-5 rounded-full bg-primary transition-transform',
                billingInterval === 'yearly' && 'translate-x-7'
              )}
            />
          </Button>
          <span className={cn('text-sm', billingInterval === 'yearly' && 'font-semibold')}>
            Yearly
            <Badge variant="secondary" className="ml-2">
              2 months free
            </Badge>
          </span>
        </div>

        <div className="mt-14 grid gap-6 md:mt-16 md:grid-cols-3 lg:grid-cols-4 w-full">
          {(Object.values(PLANS) as Array<{ id: PlanId; name: string; description: string; monthlyPrice: number; yearlyPrice: number; features: string[]; badge?: string }>)
            .filter((plan) => plan.id !== "early_adopter" || process.env.NEXT_PUBLIC_EARLY_ADOPTER_SIGNUPS_OPEN !== "false")
            .map((plan) => {
            const price = billingInterval === 'monthly' ? plan.monthlyPrice : plan.yearlyPrice
            const isPopular = plan.badge === 'Best value'

            return (
              <Card
                key={plan.id}
                className={cn(
                  'relative',
                  isPopular && 'scale-105 border-primary shadow-lg'
                )}
              >
                {plan.badge && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                    <Badge className="bg-primary">{plan.badge}</Badge>
                  </div>
                )}
                <CardHeader>
                  <CardTitle className="text-2xl">{plan.name}</CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="mt-4">
                    <span className="text-xl font-bold">${price}</span>
                    <span className="text-muted-foreground text-sm">
                      /{billingInterval === 'monthly' ? 'month' : 'year'}
                    </span>
                  </div>
                  {billingInterval === 'yearly' && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      ${(plan.yearlyPrice / 12).toFixed(2)}/month billed annually
                    </p>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-2">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                        <span className="text-sm">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Button className="w-full bg-primary hover:bg-primary/90" asChild>
                    <Link href="/sign-up">
                      Get Started
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </ScrollReveal>
    </section>
  )
}
