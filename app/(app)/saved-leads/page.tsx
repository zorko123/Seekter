"use client"

import { useState, useEffect } from "react"
import { Bookmark, Filter, Globe, Users, Tag, Edit, Trash2, CheckSquare, Square, Sparkles, ExternalLink } from "lucide-react"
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
} from "@/components/ui/dropdown-menu"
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
import { updateLead, deleteLead, bulkUpdateLeads, bulkDeleteLeads } from "@/lib/api/leads"
import { generateAiInsight, bulkGenerateAiInsights } from "@/lib/api/ai-insights"
import { useLeads } from "@/lib/swr/hooks"
import { showToast } from "@/lib/utils/toast"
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
  const [statusFilter, setStatusFilter] = useState<LeadStatus | "all">("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [tagSearchQuery, setTagSearchQuery] = useState("")
  
  // Use SWR for leads - cached and deduplicated
  const { leads, isLoading, mutate: mutateLeads } = useLeads({
    source: sourceFilter !== "all" ? sourceFilter : undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
    searchQuery: searchQuery || undefined,
    tag: tagSearchQuery || undefined,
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

  const filteredLeads = (leads || []).filter((lead) => {
    // Source filter: check for website presence, not just source type
    if (sourceFilter !== "all") {
      if (sourceFilter === "website") {
        // "With Website" - show leads that have a website (either from Find Websites or Find Clients with website)
        const hasWebsite = lead.source === "website" || 
          (lead.source === "no-website" && "website" in lead && lead.website)
        if (!hasWebsite) return false
      } else if (sourceFilter === "no-website") {
        // "No Website" - show leads that don't have a website
        const hasWebsite = lead.source === "website" || 
          (lead.source === "no-website" && "website" in lead && lead.website)
        if (hasWebsite) return false
      }
    }
    if (statusFilter !== "all" && lead.status !== statusFilter) return false
    if (
      searchQuery &&
      !lead.businessName.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !lead.category.toLowerCase().includes(searchQuery.toLowerCase())
    )
      return false
    if (
      tagSearchQuery &&
      !lead.tags?.some((tag) => tag.toLowerCase().includes(tagSearchQuery.toLowerCase()))
    )
      return false
    return true
  })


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

  const handleBulkGenerateInsights = async (leadIds: string[]) => {
    try {
      const { count } = await bulkGenerateAiInsights(leadIds)
      showToast(`Generated ${count} AI insight(s)`, "success")
      setSelectedLeads(new Set())
    } catch (error: any) {
      console.error("Failed to generate insights:", error)
      showToast(error.message || "Failed to generate insights. Please try again.", "error")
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
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label>Search</Label>
              <Input
                placeholder="Search leads..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <Label>Search by Tag</Label>
              <Input
                placeholder="Search tags..."
                value={tagSearchQuery}
                onChange={(e) => setTagSearchQuery(e.target.value)}
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="new">New</SelectItem>
                  <SelectItem value="contacted">Contacted</SelectItem>
                  <SelectItem value="replied">Replied</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                  <SelectItem value="lost">Lost</SelectItem>
                </SelectContent>
              </Select>
            </div>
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
                    <TableHead>Business</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>AI Status</TableHead>
                    <TableHead>Tags</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLeads.map((lead) => (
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
                      <TableCell className="font-medium">
                        {lead.businessName}
                        <div className="text-xs text-muted-foreground">{lead.category}</div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {lead.source === "website" ? (
                            <>
                              <Globe className="h-4 w-4" />
                              {lead.websiteUrl && (
                                <a
                                  href={lead.websiteUrl}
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
                                  href={lead.website}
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
                          {lead.confidenceScore || lead.opportunityScore || "-"}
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
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleGenerateInsight(lead.id)}
                            disabled={generatingInsightFor === lead.id}
                            title="Generate AI Insight"
                          >
                            <Sparkles className={`h-4 w-4 ${generatingInsightFor === lead.id ? "animate-pulse" : ""}`} />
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
