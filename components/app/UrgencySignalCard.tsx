"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Flame } from "lucide-react"
import type { LeadPageSignal } from "@/lib/supabase/queries/lead-pages"

interface UrgencySignalCardProps {
  signal: LeadPageSignal
}

export function UrgencySignalCard({ signal }: UrgencySignalCardProps) {
  if (!signal?.title) return null

  return (
    <Card className="bg-muted/50">
      <CardContent className="pt-4 flex flex-col flex-1">
        <p className="text-xs italic text-muted-foreground mb-2">Urgency lead signal</p>
        <div className="flex flex-start justify-between gap-2">
          <h3 className="font-semibold text-base leading-tight">{signal.title}</h3>
          {signal.trending && (
            <Badge variant="destructive" className="text-xs shrink-0">
              <Flame className="h-3 w-3 mr-0.5" />
              Trending
            </Badge>
          )}
        </div>
        <div className="mt-2 space-y-3 flex-1">
          {signal.leadPotential != null && signal.leadPotential > 0 && (
            <div>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                Lead potential
              </span>
              <p className="text-sm font-semibold text-foreground">
                ⭐ {signal.leadPotential}/10
              </p>
            </div>
          )}
          {signal.whyUrgent && (
            <div>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                Why urgent
              </span>
              <p className="text-xs text-muted-foreground mt-0.5">{signal.whyUrgent}</p>
            </div>
          )}
          {signal.target && (
            <div>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                Target
              </span>
              <p className="text-xs text-foreground/90 mt-0.5">{signal.target}</p>
            </div>
          )}
          {signal.serviceToSell && (
            <div>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                Service to sell
              </span>
              <p className="text-xs text-foreground/90 mt-0.5">{signal.serviceToSell}</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
