"use client"

import { useCallback, useEffect, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { TrendingUp } from "lucide-react"

interface TrendingNiche {
  niche: string
  monthlySearches: number
  source: "website" | "client"
  categoryName?: string
  leadScore?: number | null
  reason?: string | null
  targetBusiness?: string | null
  serviceToSell?: string | null
}

export function TrendingNiches() {
  const [niches, setNiches] = useState<TrendingNiche[]>([])
  const [loading, setLoading] = useState(true)

  const fetchNiches = useCallback(() => {
    fetch(`/api/trending-niches?t=${Date.now()}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setNiches(data.niches || [])
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  useEffect(() => {
    fetchNiches()
  }, [fetchNiches])

  // Refetch when user comes back to the tab or focuses the window (e.g. after running refresh in terminal)
  useEffect(() => {
    const refetch = () => fetchNiches()
    document.addEventListener("visibilitychange", refetch)
    window.addEventListener("focus", refetch)
    return () => {
      document.removeEventListener("visibilitychange", refetch)
      window.removeEventListener("focus", refetch)
    }
  }, [fetchNiches])

  if (loading) {
    return null
  }

  if (niches.length === 0) {
    return null
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex flex-col gap-1 mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-orange-500" />
            <h3 className="text-lg font-semibold">This Week's Trending Niches</h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Potential lead signals and where demand is heating up
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {niches.map((niche, index) => (
            <Card key={index} className="h-full flex flex-col">
              <CardContent className="pt-4 flex flex-col flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-medium text-base leading-tight">{niche.niche}</h4>
                  <Badge variant="destructive" className="text-xs shrink-0">
                    🔥 Trending
                  </Badge>
                </div>
                <div className="mt-2 space-y-3 flex-1">
                  {(niche.leadScore != null && niche.leadScore > 0) && (
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Lead potential</span>
                      <p className="text-sm font-semibold text-foreground">⭐ {niche.leadScore}/10</p>
                    </div>
                  )}
                  {niche.reason && (
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Why urgent</span>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{niche.reason}</p>
                    </div>
                  )}
                  {niche.targetBusiness && (
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Target</span>
                      <p className="text-xs text-foreground/90 mt-0.5">{niche.targetBusiness}</p>
                    </div>
                  )}
                  {niche.serviceToSell && (
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Service to sell</span>
                      <p className="text-xs text-foreground/90 mt-0.5">{niche.serviceToSell}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
