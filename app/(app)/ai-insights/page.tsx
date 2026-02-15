"use client"

import { useState, useEffect } from "react"
import { Sparkles, Globe, Users, CheckCircle2, Plus, SlidersHorizontal, ArrowUpDown } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"
import { Pagination } from "@/components/app/Pagination"
import { AiInsightDetailDrawer } from "@/components/app/AiInsightDetailDrawer"
import { deleteAiInsight } from "@/lib/api/ai-insights"
import { useAiInsights } from "@/lib/swr/hooks"
import { showToast } from "@/lib/utils/toast"
import type { LeadSource, AiInsight } from "@/lib/seekter/types"

export default function AiInsightsPage() {
  // Use SWR for insights - cached and deduplicated
  const { insights, isLoading, mutate: mutateInsights } = useAiInsights()
  
  const [searchQuery, setSearchQuery] = useState("")
  const [scoreSort, setScoreSort] = useState<"asc" | "desc" | null>(null)
  const [selectedSources, setSelectedSources] = useState<Set<LeadSource>>(new Set(["website", "client"]))
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set())
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [insightToDelete, setInsightToDelete] = useState<string | null>(null)
  const [selectedInsight, setSelectedInsight] = useState<AiInsight | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(10)

  // Enhanced search that searches by insight name (leadName)
  const matchesSearch = (insight: AiInsight, query: string): boolean => {
    if (!query) return true
    const lowerQuery = query.toLowerCase()
    return (insight.leadName || "").toLowerCase().includes(lowerQuery)
  }

  const filteredInsights = (insights || []).filter((insight) => {
    // Filter by selected sources
    if (!selectedSources.has(insight.source)) {
      return false
    }
    
    // Filter by search query
    if (searchQuery.trim() && !matchesSearch(insight, searchQuery.trim())) {
      return false
    }
    
    return true
  })

  const sortedInsights = [...filteredInsights].sort((a, b) => {
    // Score sorting
    if (scoreSort) {
      return scoreSort === "asc" 
        ? a.opportunityScore - b.opportunityScore 
        : b.opportunityScore - a.opportunityScore
    }
    // Default: sort by score descending
    return b.opportunityScore - a.opportunityScore
  })

  // Pagination calculations
  const totalInsights = sortedInsights.length
  const totalPages = Math.ceil(totalInsights / rowsPerPage)
  const startIndex = (currentPage - 1) * rowsPerPage
  const endIndex = startIndex + rowsPerPage
  const paginatedInsights = sortedInsights.slice(startIndex, endIndex)
  
  // Reset to page 1 when filters change or rows per page changes
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, selectedSources, scoreSort, rowsPerPage])

  // Adjust current page if it's out of bounds
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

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
      // Close drawer if deleting the selected insight
      if (selectedInsight?.id === insightToDelete) {
        setDrawerOpen(false)
        setSelectedInsight(null)
      }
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

  const handleInsightClick = (insight: AiInsight) => {
    setSelectedInsight(insight)
    setDrawerOpen(true)
  }

  const handleDeleteFromDrawer = async (insightId: string) => {
    setInsightToDelete(insightId)
    setDeleteConfirmOpen(true)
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
        <CardContent className="py-6">
          <div className="flex items-center gap-2">
            {/* Search Insight Field - Left side, fixed smaller width */}
            <div className="relative w-[300px]">
              <Input
                placeholder="Search insight..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full"
              />
            </div>

            {/* Score Filter - Expandable */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 border-dashed">
                  <div className="flex items-center justify-center h-4 w-4 rounded-full border border-current">
                    <Plus className="h-3 w-3" />
                  </div>
                  Score
                  {scoreSort && (
                    <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                      {scoreSort === "asc" ? "↑" : "↓"}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56" align="start">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 px-2 py-1.5">
                    <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Score</span>
                  </div>
                  <div className="space-y-1">
                    <div
                      className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-accent cursor-pointer"
                      onClick={() => setScoreSort(scoreSort === "asc" ? null : "asc")}
                    >
                      <Checkbox
                        checked={scoreSort === "asc"}
                        onCheckedChange={(checked) => setScoreSort(checked ? "asc" : null)}
                      />
                      <span className="text-sm flex-1">Ascending</span>
                    </div>
                    <div
                      className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-accent cursor-pointer"
                      onClick={() => setScoreSort(scoreSort === "desc" ? null : "desc")}
                    >
                      <Checkbox
                        checked={scoreSort === "desc"}
                        onCheckedChange={(checked) => setScoreSort(checked ? "desc" : null)}
                      />
                      <span className="text-sm flex-1">Descending</span>
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {/* View Button - Source Filter - Far right with space */}
            <div className="ml-auto">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <SlidersHorizontal className="h-4 w-4" />
                    View
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>Toggle sources</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuCheckboxItem
                    checked={selectedSources.has("website")}
                    onCheckedChange={(checked) => {
                      const newSet = new Set(selectedSources)
                      if (checked) {
                        newSet.add("website")
                      } else {
                        newSet.delete("website")
                      }
                      setSelectedSources(newSet)
                    }}
                  >
                    <Globe className="mr-2 h-4 w-4 inline" />
                    Find Websites
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={selectedSources.has("client")}
                    onCheckedChange={(checked) => {
                      const newSet = new Set(selectedSources)
                      if (checked) {
                        newSet.add("client")
                      } else {
                        newSet.delete("client")
                      }
                      setSelectedSources(newSet)
                    }}
                  >
                    <Users className="mr-2 h-4 w-4 inline" />
                    Find Clients
                  </DropdownMenuCheckboxItem>
                </DropdownMenuContent>
              </DropdownMenu>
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
        <div className="grid gap-4 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
          {paginatedInsights.map((insight) => (
            <Card 
              key={insight.id} 
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => handleInsightClick(insight)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-base line-clamp-2">
                      {insight.leadName || "Unknown Lead"}
                    </CardTitle>
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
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
                    className="shrink-0"
                  >
                    {insight.opportunityScore}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {(() => {
                    // Clean string for display in card
                    const cleanString = (str: string): string => {
                      if (!str) return ""
                      let cleaned = String(str).trim()
                      // Remove leading ": "
                      while (cleaned.startsWith(": ")) cleaned = cleaned.slice(2).trim()
                      // Remove leading quotes (even without trailing)
                      while (cleaned.startsWith('"') || cleaned.startsWith("'")) {
                        cleaned = cleaned.slice(1).trim()
                      }
                      // Remove trailing quotes (even without leading)
                      while (cleaned.endsWith('"') || cleaned.endsWith("'")) {
                        cleaned = cleaned.slice(0, -1).trim()
                      }
                      // Remove trailing comma
                      while (cleaned.endsWith(",")) cleaned = cleaned.slice(0, -1).trim()
                      return cleaned.trim()
                    }
                    return cleanString(insight.summary)
                  })()}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {totalInsights > 10 && (
        <div className="mt-4">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalInsights}
            itemsPerPage={rowsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={(newRowsPerPage) => {
              setRowsPerPage(newRowsPerPage)
              setCurrentPage(1)
            }}
          />
        </div>
      )}

      <AiInsightDetailDrawer
        insight={selectedInsight}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onDelete={handleDeleteFromDrawer}
        isDeleting={selectedInsight ? deletingIds.has(selectedInsight.id) : false}
      />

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
