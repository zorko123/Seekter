"use client"

import { useState } from "react"
import { Sparkles, Copy, Trash2, Globe, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"
import { deleteAiInsight } from "@/lib/api/ai-insights"
import { useAiInsights } from "@/lib/swr/hooks"
import { showToast } from "@/lib/utils/toast"
import type { LeadSource } from "@/lib/seekter/types"

export default function AiInsightsPage() {
  // Use SWR for insights - cached and deduplicated
  const { insights, isLoading, mutate: mutateInsights } = useAiInsights()
  
  const [sourceFilter, setSourceFilter] = useState<LeadSource | "all">("all")
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set())
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [insightToDelete, setInsightToDelete] = useState<string | null>(null)

  const [sortBy, setSortBy] = useState("score")

  const filteredInsights = (insights || []).filter(
    (insight) => sourceFilter === "all" || insight.source === sourceFilter
  )

  const sortedInsights = [...filteredInsights].sort((a, b) => {
    if (sortBy === "score") {
      return b.opportunityScore - a.opportunityScore
    }
    return new Date(b.generatedAt).getTime() - new Date(a.generatedAt).getTime()
  })

  const handleCopySummary = (text: string) => {
    navigator.clipboard.writeText(text)
    showToast("Summary copied to clipboard", "success")
  }

  const confirmDeleteInsight = (insightId: string) => {
    setInsightToDelete(insightId)
    setDeleteConfirmOpen(true)
  }

  const handleDeleteInsight = async () => {
    if (!insightToDelete) return

    setDeletingIds((prev) => new Set([...prev, insightToDelete]))
    try {
      await deleteAiInsight(insightToDelete)
      // Refresh SWR cache
      mutateInsights()
      showToast("Insight deleted", "success")
    } catch (error) {
      console.error("Failed to delete insight:", error)
      showToast("Failed to delete insight. Please try again.", "error")
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev)
        next.delete(insightToDelete!)
        return next
      })
      setDeleteConfirmOpen(false)
      setInsightToDelete(null)
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">AI Insights</h1>
        <p className="text-muted-foreground">
          AI-generated opportunity summaries and personalized outreach talking points
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Source</Label>
              <Select value={sourceFilter} onValueChange={(v) => setSourceFilter(v as any)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sources</SelectItem>
                  <SelectItem value="website">With Website</SelectItem>
                  <SelectItem value="no-website">No Website</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Sort By</Label>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="score">Opportunity Score</SelectItem>
                  <SelectItem value="date">Date Generated</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {sortedInsights.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Sparkles className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">No insights yet</h3>
            <p className="text-center text-muted-foreground">
              Generate insights by searching for websites and clients, then saving leads
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 sm:grid-cols-1 lg:grid-cols-2">
          {sortedInsights.map((insight) => (
            <Card key={insight.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-lg">
                      {insight.leadName || "Unknown Lead"}
                    </CardTitle>
                    <div className="flex items-center gap-2 mt-1">
                      {insight.source === "website" ? (
                        <Badge variant="secondary" className="text-xs flex items-center gap-1">
                          <Globe className="h-3 w-3" />
                          Find Websites
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-xs flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          Find Clients
                        </Badge>
                      )}
                    </div>
                  </div>
                  <Badge
                    variant={
                      insight.opportunityScore > 80
                        ? "default"
                        : insight.opportunityScore > 60
                        ? "secondary"
                        : "outline"
                    }
                  >
                    Score: {insight.opportunityScore}
                  </Badge>
                </div>
                <CardDescription className="mt-2">{insight.summary}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4">
                <div>
                  <h4 className="mb-2 text-sm font-semibold">What to Pitch</h4>
                  <p className="text-sm text-muted-foreground">{insight.whatToPitch}</p>
                </div>

                <Separator />

                <div>
                  <h4 className="mb-2 text-sm font-semibold">Urgency Signals</h4>
                  <div className="flex flex-wrap gap-2">
                    {insight.urgencySignals.map((signal, idx) => (
                      <Badge key={idx} variant="outline" className="text-xs">
                        {signal}
                      </Badge>
                    ))}
                  </div>
                </div>

                <Separator />

                <div className="flex-1">
                  <h4 className="mb-2 text-sm font-semibold">Talking Points</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    {insight.talkingPoints.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1 text-primary">•</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => handleCopySummary(insight.summary)}
                  >
                    <Copy className="mr-2 h-4 w-4" />
                    Copy Summary
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => confirmDeleteInsight(insight.id)}
                    disabled={deletingIds.has(insight.id)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    {deletingIds.has(insight.id) ? "Deleting..." : "Delete Insight"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete AI Insight"
        description="Are you sure you want to delete this AI insight? This action cannot be undone."
        confirmText="Delete"
        onConfirm={handleDeleteInsight}
        isLoading={insightToDelete !== null && deletingIds.has(insightToDelete)}
      />
    </div>
  )
}
