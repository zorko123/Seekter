"use client"

import { useState, useEffect } from "react"
import { Bookmark, Filter, Globe, Users, Tag, Edit, Trash2, CheckSquare, Square, Sparkles, ExternalLink, Plus, ChevronDown, ArrowUpDown, Eye, Search, SlidersHorizontal, Loader2 } from "lucide-react"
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
import { Textarea } from "@/components/ui/textarea"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { LeadDetailDrawer } from "@/components/app/LeadDetailDrawer"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"
import { Pagination } from "@/components/app/Pagination"
import { updateLead, deleteLead, bulkUpdateLeads, bulkDeleteLeads } from "@/lib/api/leads"
import { generateAiInsight, bulkGenerateAiInsights } from "@/lib/api/ai-insights"
import { useLeads } from "@/lib/swr/hooks"
import { showToast } from "@/lib/utils/toast"
import { toast } from "sonner"
import Link from "next/link"
import { createNotification } from "@/lib/api/notifications"
import type { Lead, LeadStatus, LeadSource } from "@/lib/seekter/types"

/**
 * Clean URL to show only base domain
 * Example: https://www.tmplclubs.com/locations/tmpl-avenue-a -> https://www.tmplclubs.com
 */
function cleanUrl(url: string): string {
  try {
    const urlObj = new URL(url)
    return `${urlObj.protocol}//${urlObj.hostname}`
  } catch {
    // If URL parsing fails, try to extract domain manually
    const match = url.match(/https?:\/\/([^\/]+)/)
    if (match) {
      return `${url.startsWith('https') ? 'https' : 'http'}://${match[1]}`
    }
    return url
  }
}

/**
 * Truncate URL for display
 */
function truncateUrl(url: string, maxLength: number = 50): string {
  if (url.length <= maxLength) return url
  return url.substring(0, maxLength) + "..."
}

export default function SavedLeadsPage() {
  const [sourceFilter, setSourceFilter] = useState<LeadSource | "all">("all")
  const [selectedStatuses, setSelectedStatuses] = useState<Set<LeadStatus>>(new Set(["new", "contacted", "replied", "closed", "lost"]))
  const [scoreSort, setScoreSort] = useState<"asc" | "desc" | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  
  // Column visibility state - all visible by default
  const [visibleColumns, setVisibleColumns] = useState({
    business: true,
    source: true,
    contact: true,
    location: true,
    status: true,
    score: true,
    aiStatus: true,
    tags: true,
    notes: true,
  })
  
  // Use SWR for leads - cached and deduplicated
  // Don't pass searchQuery here - we'll filter client-side for enhanced search
  const { leads, isLoading, mutate: mutateLeads } = useLeads({
    source: sourceFilter !== "all" ? sourceFilter : undefined,
  })
  
  const [selectedLeads, setSelectedLeads] = useState<Set<string>>(new Set())
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [isBulkTagDialogOpen, setIsBulkTagDialogOpen] = useState(false)
  const [isBulkStatusDialogOpen, setIsBulkStatusDialogOpen] = useState(false)
  const [bulkTagValue, setBulkTagValue] = useState("")
  const [bulkStatusValue, setBulkStatusValue] = useState<LeadStatus>("contacted")
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({})
  const [editingStatus, setEditingStatus] = useState<Record<string, LeadStatus>>({})
  const [generatingInsightFor, setGeneratingInsightFor] = useState<string | null>(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [leadToDelete, setLeadToDelete] = useState<string | null>(null)
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(10)

  // Enhanced search that searches across all fields
  const matchesSearch = (lead: Lead, query: string): boolean => {
    if (!query) return true
    const lowerQuery = query.toLowerCase()
    
    const url = "websiteUrl" in lead ? lead.websiteUrl : lead.website
    return Boolean(
      lead.businessName.toLowerCase().includes(lowerQuery) ||
      lead.category.toLowerCase().includes(lowerQuery) ||
      (url && url.toLowerCase().includes(lowerQuery)) ||
      (lead.phone && lead.phone.toLowerCase().includes(lowerQuery)) ||
      (lead.email && lead.email.toLowerCase().includes(lowerQuery)) ||
      lead.location.toLowerCase().includes(lowerQuery) ||
      (lead.tags && lead.tags.some(tag => tag.toLowerCase().includes(lowerQuery))) ||
      (lead.notes && lead.notes.toLowerCase().includes(lowerQuery))
    )
  }

  const filteredLeads = (leads || []).filter((lead) => {
    // Source filter
    if (sourceFilter !== "all" && lead.source !== sourceFilter) {
      return false
    }
    
    // Status filter - check if lead status is in selected statuses
    // If lead has no status (null/undefined), treat it as "new"
    const leadStatus = lead.status || "new"
    if (!selectedStatuses.has(leadStatus)) {
      return false
    }
    
    // Enhanced search - do client-side filtering
    if (searchQuery.trim() && !matchesSearch(lead, searchQuery.trim())) {
      return false
    }
    
    return true
  }).sort((a, b) => {
    // Score sorting
    if (scoreSort) {
      const scoreA = a.confidenceScore || a.opportunityScore || 0
      const scoreB = b.confidenceScore || b.opportunityScore || 0
      return scoreSort === "asc" ? scoreA - scoreB : scoreB - scoreA
    }
    return 0
  })

  // Pagination calculations
  const totalLeads = filteredLeads.length
  const totalPages = Math.ceil(totalLeads / rowsPerPage)
  const startIndex = (currentPage - 1) * rowsPerPage
  const endIndex = startIndex + rowsPerPage
  const paginatedLeads = filteredLeads.slice(startIndex, endIndex)
  
  // Reset to page 1 when filters change or rows per page changes
  useEffect(() => {
    setCurrentPage(1)
  }, [sourceFilter, selectedStatuses, searchQuery, scoreSort, rowsPerPage])

  // Adjust current page if it's out of bounds
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])


  const statusColors: Record<LeadStatus, string> = {
    new: "default",
    contacted: "secondary",
    replied: "outline",
    closed: "default",
    lost: "destructive",
  }

  const toggleSelectLead = (leadId: string) => {
    setSelectedLeads((prev) => {
      const next = new Set(prev)
      if (next.has(leadId)) {
        next.delete(leadId)
      } else {
        next.add(leadId)
      }
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selectedLeads.size === filteredLeads.length) {
      setSelectedLeads(new Set())
    } else {
      setSelectedLeads(new Set(filteredLeads.map((l) => l.id)))
    }
  }

  const handleBulkAction = async (action: string) => {
    const leadIds = Array.from(selectedLeads)
    if (leadIds.length === 0) return

    if (action === "delete") {
      setBulkDeleteConfirmOpen(true)
    } else if (action === "status") {
      setBulkStatusValue("contacted")
      setIsBulkStatusDialogOpen(true)
    } else if (action === "tag") {
      setBulkTagValue("")
      setIsBulkTagDialogOpen(true)
    } else if (action === "generate-insights") {
      await handleBulkGenerateInsights(leadIds)
    }
  }

  const handleGenerateInsight = async (leadId: string) => {
    setGeneratingInsightFor(leadId)
    
    // Show loading notification
    const loadingToast = toast.loading("Please wait, generating AI insight...", {
      duration: Infinity,
    })
    
    try {
      await generateAiInsight(leadId)
      
      // Dismiss loading toast
      toast.dismiss(loadingToast)
      
      // Create notification
      try {
        await createNotification({
          type: "ai_insight",
          title: "AI insight generated",
          description: "Your AI insight has been generated successfully. View it on the AI Insights page.",
        })
      } catch (error) {
        console.error("Failed to create notification:", error)
      }
      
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

  const handleBulkGenerateInsights = async (leadIds: string[]) => {
    // Show loading notification
    const loadingToast = toast.loading("Please wait, generating AI insights...", {
      duration: Infinity,
    })
    
    try {
      const { count } = await bulkGenerateAiInsights(leadIds)
      
      // Dismiss loading toast
      toast.dismiss(loadingToast)
      
      // Create notification
      if (count > 0) {
        try {
          await createNotification({
            type: "ai_insight",
            title: `${count} AI insight${count === 1 ? "" : "s"} generated`,
            description: `Successfully generated ${count} AI insight${count === 1 ? "" : "s"} for your selected leads. View them on the AI Insights page.`,
          })
        } catch (error) {
          console.error("Failed to create notification:", error)
        }
      }
      
      showToast(`Generated ${count} AI insight(s)`, "success")
      setSelectedLeads(new Set())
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

  const handleBulkDelete = async () => {
    const leadIds = Array.from(selectedLeads)
    if (leadIds.length === 0) return

    setIsDeleting(true)
    try {
      await bulkDeleteLeads(leadIds)
      mutateLeads()
      showToast(`Deleted ${leadIds.length} lead(s)`, "success")
      setSelectedLeads(new Set())
    } catch (error) {
      console.error("Failed to delete leads:", error)
      showToast("Failed to delete leads. Please try again.", "error")
    } finally {
      setIsDeleting(false)
      setBulkDeleteConfirmOpen(false)
    }
  }

  const handleBulkStatusUpdate = async () => {
    const leadIds = Array.from(selectedLeads)
    if (leadIds.length === 0) return

    try {
      await bulkUpdateLeads(leadIds, { status: bulkStatusValue })
      mutateLeads()
      showToast(`Updated status for ${leadIds.length} lead(s)`, "success")
      setSelectedLeads(new Set())
      setIsBulkStatusDialogOpen(false)
    } catch (error) {
      console.error("Failed to update status:", error)
      showToast("Failed to update status. Please try again.", "error")
    }
  }

  const handleBulkTagAdd = async () => {
    const leadIds = Array.from(selectedLeads)
    if (leadIds.length === 0 || !bulkTagValue.trim()) return

    try {
      const leadsToUpdate = (leads || []).filter((lead) => leadIds.includes(lead.id))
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
      
      mutateLeads()
      showToast(`Added tag "${bulkTagValue}" to ${updatedTagsMap.size} lead(s)`, "success")
      setSelectedLeads(new Set())
      setIsBulkTagDialogOpen(false)
      setBulkTagValue("")
    } catch (error) {
      console.error("Failed to add tag:", error)
      showToast("Failed to add tag. Please try again.", "error")
    }
  }

  const handleLeadClick = (lead: Lead) => {
    setSelectedLead(lead)
    setIsDrawerOpen(true)
  }

  const handleUpdateNotes = async (leadId: string, notes: string) => {
    try {
      setEditingNotes((prev) => ({ ...prev, [leadId]: notes }))
      await updateLead(leadId, { notes })
      mutateLeads()
      showToast("Notes updated", "success")
    } catch (error) {
      console.error("Failed to update notes:", error)
      showToast("Failed to update notes. Please try again.", "error")
    }
  }

  const handleUpdateStatus = async (leadId: string, status: LeadStatus) => {
    try {
      setEditingStatus((prev) => ({ ...prev, [leadId]: status }))
      await updateLead(leadId, { status })
      mutateLeads()
      showToast("Status updated", "success")
    } catch (error) {
      console.error("Failed to update status:", error)
      showToast("Failed to update status. Please try again.", "error")
    }
  }

  const confirmDeleteLead = (leadId: string) => {
    setLeadToDelete(leadId)
    setDeleteConfirmOpen(true)
  }

  const handleDelete = async () => {
    if (!leadToDelete) return

    setIsDeleting(true)
    try {
      await deleteLead(leadToDelete)
      mutateLeads()
      showToast("Lead deleted", "success")
    } catch (error) {
      console.error("Failed to delete lead:", error)
      showToast("Failed to delete lead. Please try again.", "error")
    } finally {
      setIsDeleting(false)
      setDeleteConfirmOpen(false)
      setLeadToDelete(null)
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Saved Leads</h1>
        <p className="text-muted-foreground">View and manage your saved leads</p>
      </div>

      <Card>
        <CardContent className="py-6">
          <div className="flex items-center gap-2">
            {/* Search Leads Field - Left side, fixed smaller width */}
            <div className="relative w-[300px]">
              <Input
                placeholder="Search leads..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full"
              />
            </div>

            {/* Status Filter - Expandable */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 border-dashed">
                  <div className="flex items-center justify-center h-4 w-4 rounded-full border border-current">
                    <Plus className="h-3 w-3" />
                  </div>
                  Status
                  {selectedStatuses.size < 5 && (
                    <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                      {selectedStatuses.size}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64" align="start">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 px-2 py-1.5">
                    <Search className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Status</span>
                  </div>
                  <div className="space-y-2">
                    {(["new", "contacted", "replied", "closed", "lost"] as LeadStatus[]).map((status) => {
                      const isChecked = selectedStatuses.has(status)
                      // Count leads with this status, treating null/undefined as "new"
                      const count = (leads || []).filter(l => {
                        const leadStatus = l.status || "new"
                        return leadStatus === status
                      }).length
                      return (
                        <div
                          key={status}
                          className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-accent cursor-pointer"
                          onClick={() => {
                            const newSet = new Set(selectedStatuses)
                            if (isChecked) {
                              newSet.delete(status)
                            } else {
                              newSet.add(status)
                            }
                            setSelectedStatuses(newSet)
                          }}
                        >
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={(checked) => {
                              const newSet = new Set(selectedStatuses)
                              if (checked) {
                                newSet.add(status)
                              } else {
                                newSet.delete(status)
                              }
                              setSelectedStatuses(newSet)
                            }}
                          />
                          <span className="text-sm flex-1 capitalize">{status}</span>
                          <span className="text-xs text-muted-foreground">{count}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </PopoverContent>
            </Popover>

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

            {/* View Button - Column Visibility - Far right with space */}
            <div className="ml-auto">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <SlidersHorizontal className="h-4 w-4" />
                    View
                  </Button>
                </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.business}
                  onCheckedChange={(checked) =>
                    setVisibleColumns({ ...visibleColumns, business: checked })
                  }
                >
                  Business
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.source}
                  onCheckedChange={(checked) =>
                    setVisibleColumns({ ...visibleColumns, source: checked })
                  }
                >
                  Source
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.contact}
                  onCheckedChange={(checked) =>
                    setVisibleColumns({ ...visibleColumns, contact: checked })
                  }
                >
                  Contact
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.location}
                  onCheckedChange={(checked) =>
                    setVisibleColumns({ ...visibleColumns, location: checked })
                  }
                >
                  Location
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.status}
                  onCheckedChange={(checked) =>
                    setVisibleColumns({ ...visibleColumns, status: checked })
                  }
                >
                  Status
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.score}
                  onCheckedChange={(checked) =>
                    setVisibleColumns({ ...visibleColumns, score: checked })
                  }
                >
                  Score
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.aiStatus}
                  onCheckedChange={(checked) =>
                    setVisibleColumns({ ...visibleColumns, aiStatus: checked })
                  }
                >
                  AI Status
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.tags}
                  onCheckedChange={(checked) =>
                    setVisibleColumns({ ...visibleColumns, tags: checked })
                  }
                >
                  Tags
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.notes}
                  onCheckedChange={(checked) =>
                    setVisibleColumns({ ...visibleColumns, notes: checked })
                  }
                >
                  Notes
                </DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>
            </div>
          </div>
        </CardContent>
      </Card>

      {filteredLeads.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Bookmark className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">No saved leads</h3>
            <p className="text-center text-muted-foreground">
              Save leads from your searches to view them here
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="flex flex-col overflow-hidden">
          <CardHeader className="flex-shrink-0">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Leads ({filteredLeads.length})</CardTitle>
                <CardDescription>Your saved leads</CardDescription>
              </div>
              {selectedLeads.size > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline">
                      Bulk Actions ({selectedLeads.size})
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem onClick={() => handleBulkAction("generate-insights")}>
                      <Sparkles className="mr-2 h-4 w-4" />
                      Generate AI Insights
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleBulkAction("tag")}>
                      <Tag className="mr-2 h-4 w-4" />
                      Add Tag
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleBulkAction("status")}>
                      Update Status
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleBulkAction("export")}>
                      Export Selected
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleBulkAction("delete")}
                      className="text-destructive"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete Selected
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
                        {selectedLeads.size === filteredLeads.length ? (
                          <CheckSquare className="h-4 w-4" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </Button>
                    </TableHead>
                    {visibleColumns.business && <TableHead>Business</TableHead>}
                    {visibleColumns.source && <TableHead>Source</TableHead>}
                    {visibleColumns.contact && <TableHead>Contact</TableHead>}
                    {visibleColumns.location && <TableHead>Location</TableHead>}
                    {visibleColumns.status && <TableHead>Status</TableHead>}
                    {visibleColumns.score && <TableHead>Score</TableHead>}
                    {visibleColumns.aiStatus && <TableHead>AI Status</TableHead>}
                    {visibleColumns.tags && <TableHead>Tags</TableHead>}
                    {visibleColumns.notes && <TableHead>Notes</TableHead>}
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedLeads.map((lead) => (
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
                          onClick={() => toggleSelectLead(lead.id)}
                        >
                          {selectedLeads.has(lead.id) ? (
                            <CheckSquare className="h-4 w-4" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </Button>
                      </TableCell>
                      {visibleColumns.business && (
                        <TableCell className="font-medium">
                          {lead.businessName}
                          <div className="text-xs text-muted-foreground">{lead.category}</div>
                        </TableCell>
                      )}
                      {visibleColumns.source && (
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {lead.source === "website" ? (
                              <>
                                <Globe className="h-4 w-4" />
                                {lead.websiteUrl && (
                                  <a
                                    href={cleanUrl(lead.websiteUrl)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sm text-primary hover:underline flex items-center gap-1"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    {truncateUrl(cleanUrl(lead.websiteUrl))}
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </>
                            ) : (
                              <>
                                <Users className="h-4 w-4" />
                                {("website" in lead && lead.website) ? (
                                  <a
                                    href={cleanUrl(lead.website)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sm text-primary hover:underline flex items-center gap-1"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    {truncateUrl(cleanUrl(lead.website))}
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                ) : (
                                  <Badge variant="destructive">No Website</Badge>
                                )}
                              </>
                            )}
                          </div>
                        </TableCell>
                      )}
                      {visibleColumns.contact && (
                        <TableCell>
                          <div className="text-sm">
                            {lead.phone && <div>{lead.phone}</div>}
                            {lead.email && (
                              <div className="text-muted-foreground">{lead.email}</div>
                            )}
                          </div>
                        </TableCell>
                      )}
                      {visibleColumns.location && <TableCell>{lead.location}</TableCell>}
                      {visibleColumns.status && (
                        <TableCell>
                          <Badge
                            variant={
                              (lead.status || "new") === "new"
                                ? "default"
                                : (lead.status || "new") === "contacted"
                                ? "secondary"
                                : (lead.status || "new") === "replied"
                                ? "outline"
                                : (lead.status || "new") === "closed"
                                ? "default"
                                : "destructive"
                            }
                            className="w-[80px] justify-center"
                          >
                            {(lead.status || "new") === "new"
                              ? "New"
                              : (lead.status || "new") === "contacted"
                              ? "Contacted"
                              : (lead.status || "new") === "replied"
                              ? "Replied"
                              : (lead.status || "new") === "closed"
                              ? "Closed"
                              : (lead.status || "new") === "lost"
                              ? "Lost"
                              : "New"}
                          </Badge>
                        </TableCell>
                      )}
                      {visibleColumns.score && (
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
                            {lead.confidenceScore || lead.opportunityScore || "-"}
                          </Badge>
                        </TableCell>
                      )}
                      {visibleColumns.aiStatus && (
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
                      )}
                      {visibleColumns.tags && (
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {lead.tags && lead.tags.length > 0 ? (
                              lead.tags.map((tag) => (
                                <Badge key={tag} variant="outline" className="text-xs">
                                  {tag}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-xs text-muted-foreground">No tags</span>
                            )}
                          </div>
                        </TableCell>
                      )}
                      {visibleColumns.notes && (
                        <TableCell>
                          <div className="w-[200px] text-sm text-muted-foreground">
                            {lead.notes ? (
                              <p className="line-clamp-3">{lead.notes}</p>
                            ) : (
                              <span className="text-muted-foreground">No notes</span>
                            )}
                          </div>
                        </TableCell>
                      )}
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleGenerateInsight(lead.id)}
                            disabled={generatingInsightFor === lead.id}
                            title="Generate AI Insight"
                          >
                            {generatingInsightFor === lead.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Sparkles className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleLeadClick(lead)}
                            title="Edit"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation()
                              confirmDeleteLead(lead.id)
                            }}
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
          {totalLeads > 10 && (
            <div className="border-t px-6 py-4">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalLeads}
                itemsPerPage={rowsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={(newRowsPerPage) => {
                  setRowsPerPage(newRowsPerPage)
                  setCurrentPage(1)
                }}
              />
            </div>
          )}
        </Card>
      )}


      <LeadDetailDrawer
        lead={selectedLead}
        open={isDrawerOpen}
        onOpenChange={(open) => {
          setIsDrawerOpen(open)
          if (!open) {
            // Refresh leads from SWR cache
            mutateLeads()
          }
        }}
        onSaveChanges={async (leadId, updates) => {
          try {
            await updateLead(leadId, updates)
            if (selectedLead && selectedLead.id === leadId) {
              setSelectedLead({ ...selectedLead, ...updates })
            }
            mutateLeads()
            showToast("Changes saved", "success")
          } catch (error) {
            console.error("Failed to save changes:", error)
            showToast("Failed to save changes. Please try again.", "error")
          }
        }}
        onDelete={async (leadId) => {
          try {
            await deleteLead(leadId)
            mutateLeads()
            showToast("Lead deleted", "success")
          } catch (error) {
            console.error("Failed to delete lead:", error)
            showToast("Failed to delete lead. Please try again.", "error")
          }
        }}
      />

      <Dialog open={isBulkTagDialogOpen} onOpenChange={setIsBulkTagDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Tag to Selected Leads</DialogTitle>
            <DialogDescription>
              Enter a tag name to add to {selectedLeads.size} selected lead(s)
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

      <Dialog open={isBulkStatusDialogOpen} onOpenChange={setIsBulkStatusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Status for Selected Leads</DialogTitle>
            <DialogDescription>
              Select a status to apply to {selectedLeads.size} selected lead(s)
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

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete Lead"
        description="Are you sure you want to delete this lead? This action cannot be undone."
        confirmText="Delete"
        onConfirm={handleDelete}
        isLoading={isDeleting}
      />

      <ConfirmDialog
        open={bulkDeleteConfirmOpen}
        onOpenChange={setBulkDeleteConfirmOpen}
        title="Delete Selected Leads"
        description={`Are you sure you want to delete ${selectedLeads.size} selected lead(s)? This action cannot be undone.`}
        confirmText="Delete All"
        onConfirm={handleBulkDelete}
        isLoading={isDeleting}
      />
    </div>
  )
}
