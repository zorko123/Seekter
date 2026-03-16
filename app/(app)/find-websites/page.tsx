"use client"

import { useState, useEffect, useRef, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { Search, Save, Tag, Copy, ExternalLink, CheckSquare, Square, Trash2, Sparkles, CheckCircle2, Loader2, Info, AlertCircle } from "lucide-react"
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
import { Pagination } from "@/components/app/Pagination"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { searchWebsites, loadMoreWebsites, type WebsiteContinuation } from "@/lib/api/search"
import { updateLead, bulkUpdateLeads, bulkDeleteLeads } from "@/lib/api/leads"
import { saveResultAsLead } from "@/lib/api/search-results"
import { generateAiInsight, bulkGenerateAiInsights } from "@/lib/api/ai-insights"
import { getSubscriptionStatus } from "@/lib/api/subscription"
import { useSettings, useSearchResults } from "@/lib/swr/hooks"
import { showToast } from "@/lib/utils/toast"
import { toast } from "sonner"
import Link from "next/link"
import { createNotification } from "@/lib/api/notifications"
import posthog from "posthog-js"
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


function FindWebsitesContent() {
  const searchParams = useSearchParams()
  
  // Use SWR for settings and search results - cached and deduplicated
  const { settings } = useSettings()
  const { results: swrResults, isLoading: isLoadingResults, mutate: mutateResults } = useSearchResults("find-websites")
  
  // Settings default value
  const defaultMaxResultsRef = useRef(20)
  const initializedRef = useRef(false)
  const prevSwrResultsRef = useRef<WebsiteLead[] | undefined>(undefined)
  const settingsInitializedRef = useRef(false)
  
  const [niche, setNiche] = useState("")
  
  // Read niche from URL query parameter
  useEffect(() => {
    const nicheParam = searchParams.get("niche")
    if (nicheParam) {
      setNiche(decodeURIComponent(nicheParam))
    }
  }, [searchParams])
  const [city, setCity] = useState("")
  // Initialize from settings if available (SWR cache), otherwise will be set when settings load
  const [maxResults, setMaxResults] = useState<number>(() => {
    return settings?.defaultMaxResults || 10
  })
  const [maxAllowedResults, setMaxAllowedResults] = useState<number | null>(null)
  const [platform, setPlatform] = useState<Platform | "all">("all")
  const [isSearching, setIsSearching] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [continuation, setContinuation] = useState<WebsiteContinuation | null>(null)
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
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  
  // Load subscription limits and type
  const [subscriptionType, setSubscriptionType] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  useEffect(() => {
    const loadLimits = async () => {
      try {
        const subscriptionData = await getSubscriptionStatus()
        const websiteMax = subscriptionData.limits.websiteMaxLeadsPerScan
        const maxAllowed = websiteMax === null || websiteMax === Infinity ? null : websiteMax
        setMaxAllowedResults(maxAllowed)
        setSubscriptionType(subscriptionData.subscription.type)
        setIsAdmin(subscriptionData.subscription.isAdmin || false)
        // Don't set maxResults here - let settings initialization handle it
      } catch (error) {
        console.error("Failed to load subscription limits:", error)
      }
    }
    loadLimits()
  }, [])
  
  // Update settings only once when first loaded
  useEffect(() => {
    if (settings && !settingsInitializedRef.current && subscriptionType !== null) {
      settingsInitializedRef.current = true
      if (isAdmin) {
        // Admin: use saved value or default to 20
        const savedValue = settings.defaultMaxResults || 20
        defaultMaxResultsRef.current = savedValue
        setMaxResults(savedValue)
      } else {
        // All plans: use saved value from settings, capped to plan limit
        const maxAllowed = maxAllowedResults || 20
        const savedValue = settings.defaultMaxResults || maxAllowed
        const cappedValue = Math.min(maxAllowed, Math.max(1, savedValue))
        defaultMaxResultsRef.current = cappedValue
        setMaxResults(cappedValue)
      }
    }
  }, [settings, maxAllowedResults, subscriptionType, isAdmin])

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
    
    // Show loading notification
    const loadingToast = toast.loading("Please wait, searching for leads...", {
      duration: Infinity,
    })
    
    try {
      // Enforce plan-based max results
      const maxAllowed = maxAllowedResults || 20
      const finalMaxResults = Math.min(maxAllowed, maxResults)
      
      const criteria: SearchCriteria = {
        niche: niche || undefined,
        city: city || undefined,
        maxResults: finalMaxResults,
        platform: platform !== "all" ? platform : undefined,
      }
      // Search for websites (API now handles saving and duplicate filtering)
      const { results: savedResults, duplicateCount = 0, continuation: nextContinuation } = await searchWebsites(criteria)
      setResults(savedResults as WebsiteLead[])
      setContinuation(nextContinuation ?? null)
      
      // Update SWR cache
      mutateResults()
      
      // Dismiss loading toast
      toast.dismiss(loadingToast)
      
      const newCount = savedResults.length
      
      // Create notification for completed search
      if (newCount > 0) {
        try {
          await createNotification({
            type: "lead",
            title: `${newCount} lead${newCount === 1 ? "" : "s"} found`,
            description: duplicateCount > 0
              ? `Found ${newCount} new business${newCount === 1 ? "" : "es"} with ${duplicateCount} duplicate${duplicateCount === 1 ? "" : "s"} filtered. View them in the results table below.`
              : `Found ${newCount} new business${newCount === 1 ? "" : "es"}. View them in the results table below.`,
          })
        } catch (error) {
          console.error("Failed to create notification:", error)
        }
      }
      
      if (duplicateCount > 0) {
        showToast(`Found ${newCount} businesses, ${duplicateCount} duplicates filtered`, "success")
      } else {
        showToast(`Found ${newCount} businesses`, "success")
      }
      try {
        posthog.capture("Created search", { source: "website", result_count: newCount })
      } catch (_) {}
    } catch (error: any) {
      toast.dismiss(loadingToast)
      console.error("Search failed:", error)

      if (error?.isNoLeadsFound || error?.name === "NoLeadsFoundError" || error?.message?.includes("No leads found")) {
        toast.error(
          <div className="flex flex-col gap-2">
            <p>{error.message || "No leads found. All results were filtered or rejected."}</p>
            <Link href="/lead-navigation" className="text-sm underline font-medium hover:text-primary">
              Navigate to Lead Navigation →
            </Link>
          </div>,
          { duration: 8000 }
        )
      } else if (error?.upgradeRequired) {
        toast.error(
          <div className="flex flex-col gap-2">
            <p>{error.message || "You've used all your website scans for this month. Upgrade your plan for more usage."}</p>
            <Link href="/pricing" className="text-sm underline font-medium hover:text-primary">
              Upgrade plan →
            </Link>
          </div>,
          { duration: 8000 }
        )
      } else {
        showToast(error?.message || "Failed to search websites. Please try again.", "error")
      }
    } finally {
      setIsSearching(false)
      setMaxResults(defaultMaxResultsRef.current)
    }
  }

  const handleLoadMore = async () => {
    if (!continuation) return
    setIsLoadingMore(true)
    const loadingToast = toast.loading("Loading more leads...", { duration: Infinity })
    try {
      const { results: moreResults, continuation: nextContinuation } = await loadMoreWebsites(continuation)
      setResults((prev) => [...prev, ...(moreResults as WebsiteLead[])])
      setContinuation(nextContinuation)
      toast.dismiss(loadingToast)
      showToast(`Added ${moreResults.length} more lead${moreResults.length === 1 ? "" : "s"} (1 scan used)`, "success")
      await mutateResults()
    } catch (error: any) {
      toast.dismiss(loadingToast)
      if (error?.upgradeRequired) {
        toast.error(error.message || "Usage limit exceeded. Upgrade for more scans.")
      } else {
        showToast(error?.message || "Failed to load more.", "error")
      }
    } finally {
      setIsLoadingMore(false)
    }
  }

  const handleSaveLead = async (leadId: string) => {
    try {
      await saveResultAsLead(leadId)
      try {
        posthog.capture("Saved lead", { source: "website" })
      } catch (_) {}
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
    const loadingToast = toast.loading("Please wait, generating AI insight...", { id: "ai-insight-single" })
    try {
      await generateAiInsight(leadId)
      toast.dismiss(loadingToast)
      showToast("AI insight generated successfully", "success")
    } catch (error: any) {
      toast.dismiss(loadingToast)
      console.error("Failed to generate insight:", error)
      if (error.code === "INSIGHT_EXISTS") {
        showToast("An insight already exists for this lead", "info")
      } else if (error?.upgradeRequired) {
        toast.error(
          <div className="flex flex-col gap-2">
            <p>{error.message || "You've used all your AI insights for this month. Upgrade your plan for more usage."}</p>
            <Link href="/pricing" className="text-sm underline font-medium hover:text-primary">Upgrade plan →</Link>
          </div>,
          { duration: 8000 }
        )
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
    const maxAllowed = maxAllowedResults || 20
    setMaxResults(Math.min(maxAllowed, loadedMaxResults))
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
      
      if (savedCount > 0) {
        try {
          posthog.capture("Saved lead", { source: "website", count: savedCount })
        } catch (_) {}
      }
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
    const loadingToast = toast.loading("Please wait, generating AI insights...", { id: "ai-insight-bulk" })
    try {
      const { count } = await bulkGenerateAiInsights(leadIds)
      toast.dismiss(loadingToast)
      showToast(`Generated ${count} AI insight(s)`, "success")
      setSelectedResults(new Set())
    } catch (error: any) {
      toast.dismiss(loadingToast)
      console.error("Failed to generate insights:", error)
      if (error?.upgradeRequired) {
        toast.error(
          <div className="flex flex-col gap-2">
            <p>{error.message || "You've used all your AI insights for this month. Upgrade your plan for more usage."}</p>
            <Link href="/pricing" className="text-sm underline font-medium hover:text-primary">Upgrade plan →</Link>
          </div>,
          { duration: 8000 }
        )
      } else {
        showToast(error.message || "Failed to generate insights. Please try again.", "error")
      }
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
            <div className="flex items-center gap-2">
              <CardTitle>Search Criteria</CardTitle>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex cursor-help text-primary hover:text-primary/90" aria-label="Search tips">
                    <Info className="h-4 w-4 shrink-0" />
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom" align="start" className="max-w-sm space-y-2 !py-3 !px-3">
                  <p className="font-semibold">How to get the best results</p>
                  <ul className="list-inside list-disc space-y-1.5 text-xs">
                    <li><strong>Niche / Industry</strong><br />Choose a clear, specific niche to avoid irrelevant results and empty scans.</li>
                    <li><strong>City / Location</strong><br />Enter a precise location for more accurate, targeted leads.</li>
                    <li><strong>Max Results</strong><br />The number of leads per scan depends on your plan.</li>
                    <li><strong>Platform / CMS</strong><br />Select &quot;Any&quot; to get the most leads. Choosing a specific platform will return fewer results and is best for pro users targeting a specific tech setup.</li>
                    <li><strong>Avoid duplicates</strong><br />Don&apos;t scan the same niche + location again in the same billing period. Want more leads? Use <strong>Load more</strong> after your search.</li>
                  </ul>
                </TooltipContent>
              </Tooltip>
            </div>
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
                  max={isAdmin ? undefined : (maxAllowedResults || 20)}
                  value={maxResults}
                  onChange={(e) => {
                    const value = Number(e.target.value)
                    if (isAdmin) {
                      // Admin: no limit
                      setMaxResults(Math.max(1, value))
                    } else if (subscriptionType === "starter") {
                      // Starter: max 10
                      setMaxResults(Math.min(10, Math.max(1, value)))
                    } else if (subscriptionType === "growth" || subscriptionType === "business") {
                      // Growth/Business: 1-15
                      const maxAllowed = maxAllowedResults || 15
                      setMaxResults(Math.min(maxAllowed, Math.max(1, value)))
                    } else {
                      // Trial or other: use maxAllowed
                      const maxAllowed = maxAllowedResults || 20
                      setMaxResults(Math.min(maxAllowed, Math.max(1, value)))
                    }
                  }}
                  className="w-full"
                  disabled={!isAdmin && !maxAllowedResults}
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
              {isSearching ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Search className="mr-2 h-4 w-4" />
                  Search
                </>
              )}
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

      {!isSearching && !isLoadingResults && results.length > 0 && (() => {
        // Pagination calculations
        const totalResults = results.length
        const totalPages = Math.ceil(totalResults / rowsPerPage)
        const startIndex = (currentPage - 1) * rowsPerPage
        const endIndex = startIndex + rowsPerPage
        const paginatedResults = results.slice(startIndex, endIndex)
        
        return (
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
                  {paginatedResults.map((lead) => (
                    <TableRow
                      key={lead.id}
                      className="cursor-pointer"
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
                        <div className="flex items-center gap-2 flex-wrap">
                          {lead.businessName}
                          {lead.tags?.includes("duplicate") && (
                            <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20 text-xs">
                              <AlertCircle className="mr-1 h-3 w-3" />
                              Duplicate
                            </Badge>
                          )}
                          {(lead as WebsiteLead).redFlags?.includes("agency_footer") && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-xs">
                                  Agency footer
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent>Site credits an agency/designer — may be harder to convert</TooltipContent>
                            </Tooltip>
                          )}
                          {((lead as WebsiteLead).redFlags?.includes("may_need_update") || (lead as WebsiteLead).redFlags?.includes("outdated_copyright")) && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs">
                                  May need update
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent>Older site—could be a good fit for redesign or refresh outreach</TooltipContent>
                            </Tooltip>
                          )}
                          {(lead as WebsiteLead).redFlags?.includes("might_be_fresh") && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge variant="outline" className="bg-slate-500/10 text-slate-600 border-slate-500/20 text-xs">
                                  Might be fresh
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent>Copyright suggests recently updated—may be less urgent for redesign</TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {lead.category}
                        </div>
                      </TableCell>
                      <TableCell>
                        {(() => {
                          const cleanUrl = (url: string): string => {
                            try {
                              const urlObj = new URL(url)
                              return `${urlObj.protocol}//${urlObj.hostname}`
                            } catch {
                              const match = url.match(/https?:\/\/([^\/]+)/)
                              if (match) {
                                return `${url.startsWith('https') ? 'https' : 'http'}://${match[1]}`
                              }
                              return url
                            }
                          }
                          const cleanedUrl = cleanUrl(lead.websiteUrl)
                          return (
                            <a
                              href={cleanedUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-primary hover:underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {cleanedUrl.length > 30 ? cleanedUrl.substring(0, 30) + "..." : cleanedUrl}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )
                        })()}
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
                            >
                              <Save className="mr-2 h-4 w-4" />
                              Save Lead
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
          {totalResults > 10 && (
            <div className="border-t px-6 py-4">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalResults}
                itemsPerPage={rowsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={(newRowsPerPage) => {
                  setRowsPerPage(newRowsPerPage)
                  setCurrentPage(1)
                }}
              />
            </div>
          )}
          {continuation && results.length > 0 && (
            <div className="border-t px-6 py-4 flex justify-center">
              <Button variant="outline" onClick={handleLoadMore} disabled={isLoadingMore}>
                {isLoadingMore ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Loading...
                  </>
                ) : (
                  "Load more (uses 1 scan)"
                )}
              </Button>
            </div>
          )}
        </Card>
        )
      })()}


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

export default function FindWebsitesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <FindWebsitesContent />
    </Suspense>
  )
}
