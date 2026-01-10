"use client"

import { useState, useEffect, useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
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
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"
import { RejectedLeadDetailDrawer, type RejectedLeadDetail } from "@/components/app/RejectedLeadDetailDrawer"
import { 
  fetchRejectedLeads, 
  deleteRejectedLead, 
  bulkDeleteRejectedLeads,
  updateRejectedLead,
  bulkUpdateRejectedLeads,
  clearRejectedLeads, 
  calculateRejectedLeadsStats, 
  type RejectedLeadsStats,
  type RejectedLeadWithDetails 
} from "@/lib/api/rejected-leads"
import { useRejectedLeads } from "@/lib/swr/hooks"
import { showToast } from "@/lib/utils/toast"
import { 
  Ban, 
  Trash2, 
  ExternalLink, 
  Filter, 
  Search,
  AlertTriangle,
  Globe,
  FileText,
  Mail,
  Sparkles,
  BarChart3,
  RefreshCcw,
  CheckSquare,
  Square,
  MoreHorizontal,
  Tag,
  StickyNote
} from "lucide-react"

const REJECTION_STAGE_LABELS: Record<string, { label: string; icon: React.ComponentType<any>; color: string }> = {
  url_filter: { label: "URL Filter", icon: Globe, color: "bg-blue-500/10 text-blue-600" },
  html_filter: { label: "HTML Filter", icon: FileText, color: "bg-orange-500/10 text-orange-600" },
  contact_filter: { label: "Contact Filter", icon: Mail, color: "bg-purple-500/10 text-purple-600" },
  ai_filter: { label: "AI Filter", icon: Sparkles, color: "bg-pink-500/10 text-pink-600" },
  score_filter: { label: "Score Filter", icon: BarChart3, color: "bg-red-500/10 text-red-600" },
}

export default function RejectedLeadsPage() {
  // Use SWR for rejected leads - cached and deduplicated
  const { rejectedLeads, isLoading, mutate } = useRejectedLeads()
  
  // Debug logging
  useEffect(() => {
    if (rejectedLeads) {
      console.log(`[Rejected Leads Page] Loaded ${rejectedLeads.length} rejected leads`)
      console.log(`[Rejected Leads Page] Sample leads:`, rejectedLeads.slice(0, 3).map(l => ({ 
        name: l.businessName, 
        stage: l.rejectionStage,
        reason: l.rejectionReason 
      })))
    }
  }, [rejectedLeads])
  
  const [searchQuery, setSearchQuery] = useState("")
  const [stageFilter, setStageFilter] = useState<string>("all")
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [clearDialogOpen, setClearDialogOpen] = useState(false)
  const [leadToDelete, setLeadToDelete] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  
  // Selection state
  const [selectedLeads, setSelectedLeads] = useState<Set<string>>(new Set())
  
  // Drawer state
  const [selectedLead, setSelectedLead] = useState<RejectedLeadDetail | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  
  // Bulk action dialogs
  const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false)
  const [bulkNoteDialogOpen, setBulkNoteDialogOpen] = useState(false)
  const [bulkTagDialogOpen, setBulkTagDialogOpen] = useState(false)
  const [bulkNote, setBulkNote] = useState("")
  const [bulkTag, setBulkTag] = useState("")
  const [isBulkUpdating, setIsBulkUpdating] = useState(false)

  // Calculate stats from SWR data
  const stats = useMemo(() => {
    if (!rejectedLeads || rejectedLeads.length === 0) return null
    return calculateRejectedLeadsStats(rejectedLeads)
  }, [rejectedLeads])

  // Filter leads client-side
  const filteredLeads = useMemo(() => {
    let filtered = [...(rejectedLeads || [])]
    
    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (lead) =>
          lead.businessName.toLowerCase().includes(query) ||
          lead.websiteUrl?.toLowerCase().includes(query) ||
          lead.rejectionReason.toLowerCase().includes(query)
      )
    }
    
    // Filter by stage
    if (stageFilter && stageFilter !== "all") {
      filtered = filtered.filter((lead) => lead.rejectionStage === stageFilter)
    }
    
    return filtered
  }, [rejectedLeads, searchQuery, stageFilter])


  // Selection handlers
  const handleSelectAll = () => {
    if (selectedLeads.size === filteredLeads.length) {
      setSelectedLeads(new Set())
    } else {
      setSelectedLeads(new Set(filteredLeads.map((lead) => lead.id)))
    }
  }

  const handleSelectLead = (leadId: string) => {
    const newSelected = new Set(selectedLeads)
    if (newSelected.has(leadId)) {
      newSelected.delete(leadId)
    } else {
      newSelected.add(leadId)
    }
    setSelectedLeads(newSelected)
  }

  const handleDeleteLead = async () => {
    if (!leadToDelete) return
    
    setIsDeleting(true)
    try {
      await deleteRejectedLead(leadToDelete)
      // Update SWR cache optimistically
      mutate(
        rejectedLeads.filter((lead) => lead.id !== leadToDelete),
        false
      )
      showToast("Rejected lead deleted", "success")
    } catch (error) {
      console.error("Error deleting lead:", error)
      showToast("Failed to delete lead", "error")
    } finally {
      setIsDeleting(false)
      setDeleteDialogOpen(false)
      setLeadToDelete(null)
    }
  }

  const handleClearAll = async () => {
    setIsDeleting(true)
    try {
      await clearRejectedLeads()
      // Update SWR cache optimistically
      mutate([], false)
      showToast("All rejected leads cleared", "success")
    } catch (error) {
      console.error("Error clearing leads:", error)
      showToast("Failed to clear leads", "error")
    } finally {
      setIsDeleting(false)
      setClearDialogOpen(false)
    }
  }

  const handleBulkDelete = async () => {
    if (selectedLeads.size === 0) return
    
    setIsDeleting(true)
    try {
      await bulkDeleteRejectedLeads(Array.from(selectedLeads))
      mutate(
        rejectedLeads.filter((lead) => !selectedLeads.has(lead.id)),
        false
      )
      setSelectedLeads(new Set())
      showToast(`${selectedLeads.size} rejected leads deleted`, "success")
    } catch (error) {
      console.error("Error bulk deleting:", error)
      showToast("Failed to delete leads", "error")
    } finally {
      setIsDeleting(false)
      setBulkDeleteDialogOpen(false)
    }
  }

  const handleBulkAddNote = async () => {
    if (selectedLeads.size === 0 || !bulkNote.trim()) return
    
    setIsBulkUpdating(true)
    try {
      await bulkUpdateRejectedLeads(Array.from(selectedLeads), { notes: bulkNote })
      // Update local state
      mutate(
        rejectedLeads.map((lead) => 
          selectedLeads.has(lead.id) ? { ...lead, notes: bulkNote } : lead
        ),
        false
      )
      setSelectedLeads(new Set())
      setBulkNote("")
      showToast(`Note added to ${selectedLeads.size} leads`, "success")
    } catch (error) {
      console.error("Error adding notes:", error)
      showToast("Failed to add notes", "error")
    } finally {
      setIsBulkUpdating(false)
      setBulkNoteDialogOpen(false)
    }
  }

  const handleBulkAddTag = async () => {
    if (selectedLeads.size === 0 || !bulkTag.trim()) return
    
    setIsBulkUpdating(true)
    try {
      // Get current tags for each selected lead and add the new tag
      const updates = Array.from(selectedLeads).map((id) => {
        const lead = rejectedLeads.find((l) => l.id === id)
        const currentTags = lead?.tags || []
        return { id, tags: [...new Set([...currentTags, bulkTag.trim()])] }
      })
      
      await bulkUpdateRejectedLeads(
        Array.from(selectedLeads), 
        { tags: updates[0]?.tags } // This is simplified - ideally we'd handle per-lead tags
      )
      
      // Update local state
      mutate(
        rejectedLeads.map((lead) => {
          if (selectedLeads.has(lead.id)) {
            const currentTags = lead.tags || []
            return { ...lead, tags: [...new Set([...currentTags, bulkTag.trim()])] }
          }
          return lead
        }),
        false
      )
      setSelectedLeads(new Set())
      setBulkTag("")
      showToast(`Tag added to ${selectedLeads.size} leads`, "success")
    } catch (error) {
      console.error("Error adding tags:", error)
      showToast("Failed to add tags", "error")
    } finally {
      setIsBulkUpdating(false)
      setBulkTagDialogOpen(false)
    }
  }

  const handleRefresh = () => {
    mutate()
  }

  const handleRowClick = (lead: RejectedLeadWithDetails) => {
    setSelectedLead(lead as RejectedLeadDetail)
    setDrawerOpen(true)
  }

  const handleSaveLeadChanges = async (leadId: string, updates: { notes?: string; tags?: string[] }) => {
    try {
      await updateRejectedLead(leadId, updates)
      mutate(
        rejectedLeads.map((lead) => 
          lead.id === leadId ? { ...lead, ...updates } : lead
        ),
        false
      )
      showToast("Changes saved", "success")
    } catch (error) {
      console.error("Error saving changes:", error)
      showToast("Failed to save changes", "error")
    }
  }

  const handleDeleteFromDrawer = async (leadId: string) => {
    try {
      await deleteRejectedLead(leadId)
      mutate(
        rejectedLeads.filter((lead) => lead.id !== leadId),
        false
      )
      showToast("Rejected lead deleted", "success")
    } catch (error) {
      console.error("Error deleting lead:", error)
      showToast("Failed to delete lead", "error")
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  }


  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      {/* Action Buttons */}
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isLoading}>
          <RefreshCcw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
        {rejectedLeads.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setClearDialogOpen(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Clear All
          </Button>
        )}
      </div>

      {/* Stats Cards */}
      {stats && stats.total > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2">
                <Ban className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Total Rejected</span>
              </div>
              <p className="mt-2 text-2xl font-bold">{stats.total}</p>
            </CardContent>
          </Card>
          {Object.entries(stats.byStage).map(([stage, count]) => {
            const stageInfo = REJECTION_STAGE_LABELS[stage]
            const StageIcon = stageInfo?.icon || Ban
            return (
              <Card key={stage}>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2">
                    <StageIcon className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">{stageInfo?.label || stage}</span>
                  </div>
                  <p className="mt-2 text-2xl font-bold">{count}</p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Search</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by name, URL, or reason..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Rejection Stage</Label>
              <Select value={stageFilter} onValueChange={setStageFilter}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="All Stages" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Stages</SelectItem>
                  {Object.entries(REJECTION_STAGE_LABELS).map(([stage, info]) => (
                    <SelectItem key={stage} value={stage}>
                      {info.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Rejected Leads Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Rejected Leads ({filteredLeads.length})</CardTitle>
            <CardDescription>
              Leads that were filtered out during the search process
            </CardDescription>
          </div>
          {selectedLeads.size > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <MoreHorizontal className="mr-2 h-4 w-4" />
                  Bulk Actions ({selectedLeads.size})
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setBulkNoteDialogOpen(true)}>
                  <StickyNote className="mr-2 h-4 w-4" />
                  Add Note
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setBulkTagDialogOpen(true)}>
                  <Tag className="mr-2 h-4 w-4" />
                  Add Tag
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={() => setBulkDeleteDialogOpen(true)}
                  className="text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Selected
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : filteredLeads.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <AlertTriangle className="h-12 w-12 text-muted-foreground/50" />
              <h3 className="mt-4 text-lg font-semibold">No Rejected Leads</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {searchQuery || stageFilter !== "all"
                  ? "No leads match your filters"
                  : "Rejected leads from your searches will appear here"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={handleSelectAll}
                      >
                        {selectedLeads.size === filteredLeads.length && filteredLeads.length > 0 ? (
                          <CheckSquare className="h-4 w-4" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </Button>
                    </TableHead>
                    <TableHead>Business</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead>Rejection Reason</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>AI Decision</TableHead>
                    <TableHead>Tags</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="w-[80px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLeads.map((lead) => {
                    const stageInfo = REJECTION_STAGE_LABELS[lead.rejectionStage]
                    const StageIcon = stageInfo?.icon || Ban
                    const isSelected = selectedLeads.has(lead.id)
                    return (
                      <TableRow 
                        key={lead.id}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleRowClick(lead)}
                      >
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => handleSelectLead(lead.id)}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">{lead.businessName}</span>
                            {lead.websiteUrl && (
                              <a
                                href={lead.websiteUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary w-fit"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {lead.websiteUrl.length > 30 
                                  ? lead.websiteUrl.substring(0, 30) + "..." 
                                  : lead.websiteUrl}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={stageInfo?.color}>
                            <StageIcon className="mr-1 h-3 w-3" />
                            {stageInfo?.label || lead.rejectionStage}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground line-clamp-2 max-w-[200px]">
                            {lead.rejectionReason}
                          </span>
                        </TableCell>
                        <TableCell>
                          {lead.confidenceScore !== undefined && lead.confidenceScore !== null ? (
                            <Badge
                              variant={
                                lead.confidenceScore >= 70
                                  ? "secondary"
                                  : lead.confidenceScore >= 50
                                  ? "outline"
                                  : "destructive"
                              }
                            >
                              {lead.confidenceScore}/100
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {lead.aiDecision ? (
                            <Badge
                              variant={lead.aiDecision === "PASS" ? "secondary" : "destructive"}
                              className="w-fit"
                            >
                              {lead.aiDecision}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">N/A</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1 max-w-[100px]">
                            {lead.tags && lead.tags.length > 0 ? (
                              lead.tags.slice(0, 2).map((tag: string) => (
                                <Badge key={tag} variant="outline" className="text-xs">
                                  {tag}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-xs text-muted-foreground">-</span>
                            )}
                            {lead.tags && lead.tags.length > 2 && (
                              <Badge variant="outline" className="text-xs">
                                +{lead.tags.length - 2}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {formatDate(lead.createdAt)}
                          </span>
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setLeadToDelete(lead.id)
                              setDeleteDialogOpen(true)
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>


      {/* Detail Drawer */}
      <RejectedLeadDetailDrawer
        lead={selectedLead}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onSaveChanges={handleSaveLeadChanges}
        onDelete={handleDeleteFromDrawer}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Delete Rejected Lead"
        description="Are you sure you want to delete this rejected lead record?"
        confirmText="Delete"
        onConfirm={handleDeleteLead}
        isLoading={isDeleting}
      />

      {/* Clear All Confirmation Dialog */}
      <ConfirmDialog
        open={clearDialogOpen}
        onOpenChange={setClearDialogOpen}
        title="Clear All Rejected Leads"
        description={`Are you sure you want to clear all ${rejectedLeads.length} rejected lead records? This action cannot be undone.`}
        confirmText="Clear All"
        onConfirm={handleClearAll}
        isLoading={isDeleting}
      />

      {/* Bulk Delete Confirmation Dialog */}
      <ConfirmDialog
        open={bulkDeleteDialogOpen}
        onOpenChange={setBulkDeleteDialogOpen}
        title="Delete Selected Leads"
        description={`Are you sure you want to delete ${selectedLeads.size} rejected lead records? This action cannot be undone.`}
        confirmText="Delete"
        onConfirm={handleBulkDelete}
        isLoading={isDeleting}
      />

      {/* Bulk Note Dialog */}
      <Dialog open={bulkNoteDialogOpen} onOpenChange={setBulkNoteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Note to {selectedLeads.size} Leads</DialogTitle>
            <DialogDescription>
              This note will be added to all selected rejected leads.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Textarea
              placeholder="Enter note..."
              value={bulkNote}
              onChange={(e) => setBulkNote(e.target.value)}
              className="min-h-[100px]"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkNoteDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleBulkAddNote} 
              disabled={!bulkNote.trim() || isBulkUpdating}
            >
              {isBulkUpdating ? "Adding..." : "Add Note"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Tag Dialog */}
      <Dialog open={bulkTagDialogOpen} onOpenChange={setBulkTagDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Tag to {selectedLeads.size} Leads</DialogTitle>
            <DialogDescription>
              This tag will be added to all selected rejected leads.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Enter tag name..."
              value={bulkTag}
              onChange={(e) => setBulkTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  handleBulkAddTag()
                }
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkTagDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleBulkAddTag} 
              disabled={!bulkTag.trim() || isBulkUpdating}
            >
              {isBulkUpdating ? "Adding..." : "Add Tag"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
