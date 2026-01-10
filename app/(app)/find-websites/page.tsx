"use client"

import { useState, useEffect, useRef } from "react"
import { Search, Save, Tag, Copy, ExternalLink, CheckSquare, Square, Trash2, Sparkles, CheckCircle2, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { LeadDetailDrawer } from "@/components/app/LeadDetailDrawer"
import { SavedSearches } from "@/components/app/SavedSearches"
import { SearchableSelect } from "@/components/app/SearchableSelect"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"
import { searchWebsites } from "@/lib/api/search"
import { updateLead, bulkUpdateLeads, bulkDeleteLeads } from "@/lib/api/leads"
import { saveSearchResults, saveResultAsLead } from "@/lib/api/search-results"
import { generateAiInsight, bulkGenerateAiInsights } from "@/lib/api/ai-insights"
import { useSettings, useSearchResults } from "@/lib/swr/hooks"
import { showToast } from "@/lib/utils/toast"
import type { WebsiteLead, Platform, SavedSearch, SearchCriteria, LeadStatus } from "@/lib/seekter/types"

// Platform options for no-code/low-code tools
const platformOptions = [
  { value: "all", label: "Any" },
  { value: "Webflow", label: "Webflow" },
  { value: "WordPress", label: "WordPress" },
  { value: "Wix", label: "Wix" },
  { value: "Framer", label: "Framer" },
  { value: "Squarespace", label: "Squarespace" },
  { value: "Shopify", label: "Shopify" },
  { value: "Bubble", label: "Bubble" },
  { value: "Adalo", label: "Adalo" },
  { value: "Glide", label: "Glide" },
  { value: "Softr", label: "Softr" },
  { value: "Carrd", label: "Carrd" },
  { value: "Notion", label: "Notion" },
  { value: "Airtable", label: "Airtable" },
  { value: "Zapier", label: "Zapier" },
  { value: "Make", label: "Make (Integromat)" },
  { value: "Drupal", label: "Drupal" },
  { value: "Joomla", label: "Joomla" },
  { value: "Magento", label: "Magento" },
  { value: "PrestaShop", label: "PrestaShop" },
  { value: "WooCommerce", label: "WooCommerce" },
  { value: "BigCommerce", label: "BigCommerce" },
  { value: "Ghost", label: "Ghost" },
  { value: "Strapi", label: "Strapi" },
  { value: "Contentful", label: "Contentful" },
  { value: "Sanity", label: "Sanity" },
  { value: "Other", label: "Other" },
]


export default function FindWebsitesPage() {
  // Use SWR for settings and search results - cached and deduplicated
  const { settings } = useSettings()
  const { results: swrResults, isLoading: isLoadingResults, mutate: mutateResults } = useSearchResults("find-websites")
  
  // Settings default value
  const defaultMaxResultsRef = useRef(20)
  const initializedRef = useRef(false)
  const prevSwrResultsRef = useRef<WebsiteLead[] | undefined>(undefined)
  const settingsInitializedRef = useRef(false)
  
  const [niche, setNiche] = useState("")
  const [city, setCity] = useState("")
  const [maxResults, setMaxResults] = useState(20)
  const [platform, setPlatform] = useState<Platform | "all">("all")
  const [isSearching, setIsSearching] = useState(false)
  const [results, setResults] = useState<WebsiteLead[]>([])
  const [selectedResults, setSelectedResults] = useState<Set<string>>(new Set())
  const [selectedLead, setSelectedLead] = useState<WebsiteLead | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [isBulkTagDialogOpen, setIsBulkTagDialogOpen] = useState(false)
  const [isBulkStatusDialogOpen, setIsBulkStatusDialogOpen] = useState(false)
  const [bulkTagValue, setBulkTagValue] = useState("")
  const [bulkStatusValue, setBulkStatusValue] = useState<LeadStatus>("contacted")
  const [generatingInsightFor, setGeneratingInsightFor] = useState<string | null>(null)
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  
  // Update settings only once when first loaded
  useEffect(() => {
    if (settings && !settingsInitializedRef.current) {
      settingsInitializedRef.current = true
      const cappedValue = Math.min(20, settings.defaultMaxResults)
      defaultMaxResultsRef.current = cappedValue
      setMaxResults(cappedValue)
    }
  }, [settings])

  // Sync results with SWR cache (updates when cache is revalidated)
  useEffect(() => {
    if (swrResults) {
      // Only sync if SWR results actually changed (compare by IDs to avoid infinite loops)
      const prevIds = prevSwrResultsRef.current 
        ? new Set<string>(prevSwrResultsRef.current.map(r => r.id))
        : new Set<string>()
      const swrIds = new Set<string>(swrResults.map(r => r.id))
      const idsMatch = prevIds.size === swrIds.size && 
        Array.from(prevIds).every(id => swrIds.has(id))
      
      if (!idsMatch) {
        setResults(swrResults as WebsiteLead[])
        prevSwrResultsRef.current = swrResults as WebsiteLead[]
      }
      initializedRef.current = true
    }
  }, [swrResults])

  const handleSearch = async () => {
    setIsSearching(true)
    setSelectedResults(new Set())
    try {
      const criteria: SearchCriteria = {
        niche: niche || undefined,
        city: city || undefined,
        maxResults: Math.min(20, maxResults),
        platform: platform !== "all" ? platform : undefined,
      }
      // Search for websites
      const searchResults = await searchWebsites(criteria)
      
      // Save results to Supabase
      const savedResults = await saveSearchResults(searchResults, "find-websites")
      setResults(savedResults as WebsiteLead[])
      
      // Count duplicates
      const duplicateCount = savedResults.filter(lead => lead.tags?.includes("duplicate")).length
      const newCount = savedResults.length - duplicateCount
      
      // Update SWR cache
      mutateResults()
      
      if (duplicateCount > 0) {
        showToast(`Found ${newCount} new businesses, ${duplicateCount} duplicates filtered`, "success")
      } else {
        showToast(`Found ${savedResults.length} businesses`, "success")
      }
    } catch (error) {
      console.error("Search failed:", error)
      showToast("Failed to search websites. Please try again.", "error")
    } finally {
      setIsSearching(false)
      setMaxResults(defaultMaxResultsRef.current)
    }
  }


  const handleSaveLead = async (leadId: string) => {
    try {
      await saveResultAsLead(leadId)
      // Remove from results list after saving
      setResults((prev) => prev.filter((r) => r.id !== leadId))
      // Revalidate SWR cache to sync across tabs/browsers
      await mutateResults()
      showToast("Lead saved successfully", "success")
    } catch (error: any) {
      console.error("Failed to save lead:", error)
      if (error.code === "DUPLICATE_LEAD") {
        showToast("This lead already exists in your saved leads", "error")
      } else {
        showToast(error.message || "Failed to save lead. Please try again.", "error")
      }
    }
  }

  const handleGenerateInsight = async (leadId: string) => {
    setGeneratingInsightFor(leadId)
    try {
      await generateAiInsight(leadId)
      showToast("AI insight generated successfully", "success")
    } catch (error: any) {
      console.error("Failed to generate insight:", error)
      if (error.code === "INSIGHT_EXISTS") {
        showToast("An insight already exists for this lead", "info")
      } else {
        showToast(error.message || "Failed to generate insight. Please try again.", "error")
      }
    } finally {
      setGeneratingInsightFor(null)
    }
  }

  const handleLoadSearch = (search: SavedSearch) => {
    setNiche(search.criteria.niche || "")
    setCity(search.criteria.city || "")
    const loadedMaxResults = search.criteria.maxResults || defaultMaxResultsRef.current
    setMaxResults(Math.min(20, loadedMaxResults))
    setPlatform((search.criteria.platform as Platform) || "all")
  }

  const handleLeadClick = (lead: WebsiteLead) => {
    setSelectedLead(lead)
    setIsDrawerOpen(true)
  }

  const toggleSelectResult = (resultId: string) => {
    setSelectedResults((prev) => {
      const next = new Set(prev)
      if (next.has(resultId)) {
        next.delete(resultId)
      } else {
        next.add(resultId)
      }
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selectedResults.size === results.length) {
      setSelectedResults(new Set())
    } else {
      setSelectedResults(new Set(results.map((r) => r.id)))
    }
  }

  const handleBulkAction = async (action: string) => {
    const leadIds = Array.from(selectedResults)
    if (leadIds.length === 0) return

    if (action === "delete") {
      setBulkDeleteConfirmOpen(true)
    } else if (action === "status") {
      setBulkStatusValue("contacted")
      setIsBulkStatusDialogOpen(true)
    } else if (action === "tag") {
      setBulkTagValue("")
      setIsBulkTagDialogOpen(true)
    } else if (action === "save") {
      await handleBulkSave(leadIds)
    } else if (action === "generate-insights") {
      await handleBulkGenerateInsights(leadIds)
    }
  }

  const handleBulkDelete = async () => {
    const leadIds = Array.from(selectedResults)
    if (leadIds.length === 0) return

    setIsDeleting(true)
    try {
      await bulkDeleteLeads(leadIds)
      setResults((prev) => prev.filter((lead) => !leadIds.includes(lead.id)))
      showToast(`Removed ${leadIds.length} result(s)`, "success")
      setSelectedResults(new Set())
    } catch (error) {
      console.error("Failed to delete results:", error)
      showToast("Failed to delete results. Please try again.", "error")
    } finally {
      setIsDeleting(false)
      setBulkDeleteConfirmOpen(false)
    }
  }

  const handleBulkSave = async (leadIds: string[]) => {
    try {
      let savedCount = 0
      let errorCount = 0
      
      for (const leadId of leadIds) {
        try {
          await saveResultAsLead(leadId)
          savedCount++
        } catch (error: any) {
          if (error.code === "DUPLICATE_LEAD") {
            errorCount++
          } else {
            throw error
          }
        }
      }
      
      // Remove saved leads from results
      setResults((prev) => prev.filter((r) => !leadIds.includes(r.id) || errorCount > 0))
      
      // Revalidate SWR cache to sync across tabs/browsers
      await mutateResults()
      
      if (errorCount > 0) {
        showToast(`Saved ${savedCount} lead(s). ${errorCount} already existed.`, "info")
      } else {
        showToast(`Saved ${savedCount} lead(s)`, "success")
      }
      setSelectedResults(new Set())
    } catch (error: any) {
      console.error("Failed to save leads:", error)
      showToast(error.message || "Failed to save leads. Please try again.", "error")
    }
  }

  const handleBulkGenerateInsights = async (leadIds: string[]) => {
    try {
      const { count } = await bulkGenerateAiInsights(leadIds)
      showToast(`Generated ${count} AI insight(s)`, "success")
      setSelectedResults(new Set())
    } catch (error: any) {
      console.error("Failed to generate insights:", error)
      showToast(error.message || "Failed to generate insights. Please try again.", "error")
    }
  }

  const handleBulkStatusUpdate = async () => {
    const leadIds = Array.from(selectedResults)
    if (leadIds.length === 0) return

    try {
      await bulkUpdateLeads(leadIds, { status: bulkStatusValue })
      setResults((prev) =>
        prev.map((lead) =>
          leadIds.includes(lead.id) ? { ...lead, status: bulkStatusValue } : lead
        )
      )
      showToast(`Updated status for ${leadIds.length} lead(s)`, "success")
      setSelectedResults(new Set())
      setIsBulkStatusDialogOpen(false)
    } catch (error) {
      console.error("Failed to update status:", error)
      showToast("Failed to update status. Please try again.", "error")
    }
  }

  const handleBulkTagAdd = async () => {
    const leadIds = Array.from(selectedResults)
    if (leadIds.length === 0 || !bulkTagValue.trim()) return

    try {
      const leadsToUpdate = results.filter((lead) => leadIds.includes(lead.id))
      const updatedTagsMap = new Map<string, string[]>()
      
      leadsToUpdate.forEach((lead) => {
        const currentTags = lead.tags || []
        if (!currentTags.includes(bulkTagValue.trim())) {
          updatedTagsMap.set(lead.id, [...currentTags, bulkTagValue.trim()])
        }
      })
      
      for (const [leadId, newTags] of updatedTagsMap.entries()) {
        await updateLead(leadId, { tags: newTags })
      }
      
      setResults((prev) =>
        prev.map((lead) => {
          if (leadIds.includes(lead.id)) {
            const currentTags = lead.tags || []
            if (!currentTags.includes(bulkTagValue.trim())) {
              return { ...lead, tags: [...currentTags, bulkTagValue.trim()] }
            }
          }
          return lead
        })
      )
      showToast(`Added tag "${bulkTagValue}" to ${updatedTagsMap.size} lead(s)`, "success")
      setSelectedResults(new Set())
      setIsBulkTagDialogOpen(false)
      setBulkTagValue("")
    } catch (error) {
      console.error("Failed to add tag:", error)
      showToast("Failed to add tag. Please try again.", "error")
    }
  }

  const handleSaveChanges = async (leadId: string, updates: { status?: LeadStatus; notes?: string; tags?: string[] }) => {
    try {
      await updateLead(leadId, updates)
      setResults((prev) =>
        prev.map((lead) => (lead.id === leadId ? { ...lead, ...updates } : lead))
      )
      if (selectedLead && selectedLead.id === leadId) {
        setSelectedLead({ ...selectedLead, ...updates })
      }
      showToast("Changes saved", "success")
    } catch (error) {
      console.error("Failed to save changes:", error)
      showToast("Failed to save changes. Please try again.", "error")
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Find Websites</h1>
        <p className="text-muted-foreground">
          Discover businesses with existing websites that could benefit from redesign or migration
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Search Criteria</CardTitle>
            <CardDescription>
              Find businesses by niche, location, and platform
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-1">
                <Label htmlFor="niche">Niche / Industry</Label>
                <Input
                  id="niche"
                  placeholder="e.g., Restaurants, Fitness, Healthcare"
                  value={niche}
                  onChange={(e) => setNiche(e.target.value)}
                  className="w-full"
                />
              </div>
              <div className="space-y-2 sm:col-span-1">
                <Label htmlFor="city">City / Location</Label>
                <Input
                  id="city"
                  placeholder="e.g., New York, Los Angeles"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full"
                />
              </div>
              <div className="space-y-2 sm:col-span-1">
                <Label htmlFor="max-results">Max Results</Label>
                <Input
                  id="max-results"
                  type="number"
                  min="1"
                  max="20"
                  value={maxResults}
                  onChange={(e) => {
                    const value = Number(e.target.value)
                    setMaxResults(Math.min(20, Math.max(1, value)))
                  }}
                  className="w-full"
                />
              </div>
              <div className="space-y-2 sm:col-span-1">
                <Label htmlFor="platform">Platform / CMS</Label>
                <SearchableSelect
                  id="platform"
                  options={platformOptions}
                  value={platform}
                  onValueChange={(v) => setPlatform(v as Platform | "all")}
                  placeholder="Any"
                  searchPlaceholder="Search platforms..."
                  emptyMessage="No platform found."
                  className="w-full"
                />
              </div>
            </div>
            <Button onClick={handleSearch} disabled={isSearching} className="w-full">
              <Search className="mr-2 h-4 w-4" />
              {isSearching ? "Searching..." : "Search"}
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Quick Access</CardTitle>
          </CardHeader>
          <CardContent>
            <SavedSearches 
              source="website" 
              onLoadSearch={handleLoadSearch}
              currentCriteria={{
                niche: niche || undefined,
                city: city || undefined,
                maxResults,
                platform: platform !== "all" ? platform : undefined,
              }}
            />
          </CardContent>
        </Card>
      </div>

      {(isSearching || isLoadingResults) && (
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {!isSearching && !isLoadingResults && results.length > 0 && (
        <Card className="flex flex-col overflow-hidden">
          <CardHeader className="flex-shrink-0">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Results ({results.length})</CardTitle>
                <CardDescription>Found businesses with websites</CardDescription>
              </div>
              {selectedResults.size > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline">
                      Bulk Actions ({selectedResults.size})
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem onClick={() => handleBulkAction("save")}>
                      <Save className="mr-2 h-4 w-4" />
                      Save Selected
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleBulkAction("generate-insights")}>
                      <Sparkles className="mr-2 h-4 w-4" />
                      Generate AI Insights
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => handleBulkAction("tag")}>
                      <Tag className="mr-2 h-4 w-4" />
                      Add Tag
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleBulkAction("status")}>
                      Update Status
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => handleBulkAction("delete")}
                      className="text-destructive"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Remove Selected
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden">
            <div className="h-full overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={toggleSelectAll}
                      >
                        {selectedResults.size === results.length ? (
                          <CheckSquare className="h-4 w-4" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </Button>
                    </TableHead>
                    <TableHead>Business</TableHead>
                    <TableHead>Website</TableHead>
                    <TableHead>Platform</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>AI Status</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((lead) => (
                    <TableRow
                      key={lead.id}
                      className={`cursor-pointer ${lead.tags?.includes("duplicate") ? "opacity-60 bg-muted/30" : ""}`}
                      onClick={() => handleLeadClick(lead)}
                    >
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => toggleSelectResult(lead.id)}
                        >
                          {selectedResults.has(lead.id) ? (
                            <CheckSquare className="h-4 w-4" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </Button>
                      </TableCell>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          {lead.businessName}
                          {lead.tags?.includes("duplicate") && (
                            <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20 text-xs">
                              <AlertCircle className="mr-1 h-3 w-3" />
                              Duplicate
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {lead.category}
                        </div>
                      </TableCell>
                      <TableCell>
                        <a
                          href={lead.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-primary hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {lead.websiteUrl.length > 30 ? lead.websiteUrl.substring(0, 30) + "..." : lead.websiteUrl}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{lead.platform}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {lead.phone && <div>{lead.phone}</div>}
                          {lead.email && (
                            <div className="text-muted-foreground">{lead.email}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{lead.location}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            lead.status === "new"
                              ? "default"
                              : lead.status === "contacted"
                              ? "secondary"
                              : lead.status === "replied"
                              ? "outline"
                              : lead.status === "closed"
                              ? "default"
                              : "destructive"
                          }
                          className="w-[80px] justify-center"
                        >
                          {lead.status === "new"
                            ? "New"
                            : lead.status === "contacted"
                            ? "Contacted"
                            : lead.status === "replied"
                            ? "Replied"
                            : lead.status === "closed"
                            ? "Closed"
                            : lead.status === "lost"
                            ? "Lost"
                            : "New"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            (lead.confidenceScore || lead.opportunityScore || 0) >= 90
                              ? "default"
                              : (lead.confidenceScore || lead.opportunityScore || 0) >= 70
                              ? "secondary"
                              : "outline"
                          }
                        >
                          {lead.confidenceScore || lead.opportunityScore || 0}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {lead.aiVerified ? (
                          <Badge variant="default" className="bg-green-500/10 text-green-600 border border-green-500/20">
                            <Sparkles className="mr-1 h-3 w-3" />
                            AI Verified
                          </Badge>
                        ) : lead.aiDecision === "PASS" ? (
                          <Badge variant="secondary">
                            AI Pass
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="w-[200px] text-sm text-muted-foreground">
                          {lead.notes ? (
                            <p className="line-clamp-3">{lead.notes}</p>
                          ) : (
                            <span className="text-muted-foreground">No notes</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <span className="sr-only">Open menu</span>
                              <span>⋯</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem 
                              onClick={() => handleSaveLead(lead.id)}
                              disabled={lead.tags?.includes("duplicate")}
                            >
                              <Save className="mr-2 h-4 w-4" />
                              {lead.tags?.includes("duplicate") ? "Duplicate (Cannot Save)" : "Save Lead"}
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => handleGenerateInsight(lead.id)}
                              disabled={generatingInsightFor === lead.id}
                            >
                              <Sparkles className="mr-2 h-4 w-4" />
                              {generatingInsightFor === lead.id ? "Generating..." : "Generate AI Insight"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem>
                              <Tag className="mr-2 h-4 w-4" />
                              Add Tag
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <Copy className="mr-2 h-4 w-4" />
                              Copy URL
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}


      <LeadDetailDrawer
        lead={selectedLead}
        open={isDrawerOpen}
        onOpenChange={setIsDrawerOpen}
        onSaveChanges={handleSaveChanges}
      />

      {/* Bulk Tag Dialog */}
      <Dialog open={isBulkTagDialogOpen} onOpenChange={setIsBulkTagDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Tag to Selected Results</DialogTitle>
            <DialogDescription>
              Enter a tag name to add to {selectedResults.size} selected result(s)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Tag name"
              value={bulkTagValue}
              onChange={(e) => setBulkTagValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && bulkTagValue.trim()) {
                  e.preventDefault()
                  handleBulkTagAdd()
                }
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsBulkTagDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleBulkTagAdd} disabled={!bulkTagValue.trim()}>
              Add Tag
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Status Dialog */}
      <Dialog open={isBulkStatusDialogOpen} onOpenChange={setIsBulkStatusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Status for Selected Results</DialogTitle>
            <DialogDescription>
              Select a status to apply to {selectedResults.size} selected result(s)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Select value={bulkStatusValue} onValueChange={(v) => setBulkStatusValue(v as LeadStatus)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="contacted">Contacted</SelectItem>
                <SelectItem value="replied">Replied</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
                <SelectItem value="lost">Lost</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsBulkStatusDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleBulkStatusUpdate}>Update Status</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {!isSearching && !isLoadingResults && results.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Search className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">No results yet</h3>
            <p className="text-center text-muted-foreground">
              Enter your search criteria and click Search to find businesses with websites
            </p>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={bulkDeleteConfirmOpen}
        onOpenChange={setBulkDeleteConfirmOpen}
        title="Delete Selected Results"
        description={`Are you sure you want to delete ${selectedResults.size} selected result(s)? This action cannot be undone.`}
        confirmText="Delete All"
        onConfirm={handleBulkDelete}
        isLoading={isDeleting}
      />
    </div>
  )
}
