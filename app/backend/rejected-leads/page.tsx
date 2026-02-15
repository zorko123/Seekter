"use client"

import { useState, useEffect, useMemo } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { checkIsAdmin } from "@/lib/api/admin"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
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
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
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
import { Pagination } from "@/components/app/Pagination"
import { RejectedLeadDetailDrawer, type RejectedLeadDetail } from "@/components/app/RejectedLeadDetailDrawer"
import { 
  deleteRejectedLead, 
  bulkDeleteRejectedLeads,
  updateRejectedLead,
  bulkUpdateRejectedLeads,
  clearRejectedLeads, 
  calculateRejectedLeadsStats, 
  type RejectedLeadsStats,
  type RejectedLeadWithDetails 
} from "@/lib/api/rejected-leads"
import { useAdminRejectedLeads } from "@/lib/swr/hooks"
import { showToast } from "@/lib/utils/toast"
import UnauthorizedPage from "@/components/app/UnauthorizedPage"
import { 
  Ban, 
  Trash2, 
  ExternalLink, 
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
  StickyNote,
  Plus,
  SlidersHorizontal,
  Users
} from "lucide-react"

const REJECTION_STAGE_LABELS: Record<string, { label: string; icon: React.ComponentType<any>; color: string }> = {
  url_filter: { label: "URL Filter", icon: Globe, color: "bg-blue-500/10 text-blue-600" },
  html_filter: { label: "HTML Filter", icon: FileText, color: "bg-orange-500/10 text-orange-600" },
  contact_filter: { label: "Contact Filter", icon: Mail, color: "bg-purple-500/10 text-purple-600" },
  ai_filter: { label: "AI Filter", icon: Sparkles, color: "bg-pink-500/10 text-pink-600" },
  score_filter: { label: "Score Filter", icon: BarChart3, color: "bg-red-500/10 text-red-600" },
  duplicate: { label: "Duplicate", icon: Ban, color: "bg-yellow-500/10 text-yellow-600" },
}

export default function AdminRejectedLeadsPage() {
  const { user, loading: authLoading } = useAuth()
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [isChecking, setIsChecking] = useState(true)
  
  // Use admin hook for rejected leads - fetch ALL leads
  const { rejectedLeads, isLoading, mutate, isError } = useAdminRejectedLeads()
  
  // Debug logging
  useEffect(() => {
    console.log(`[Admin Rejected Leads Page] Loaded ${rejectedLeads?.length || 0} rejected leads`)
    if (isError) {
      console.error("[Admin Rejected Leads Page] Error loading rejected leads:", isError)
    }
  }, [rejectedLeads, isError])
  
  // Fetch all users separately for the filter
  const [uniqueUsers, setUniqueUsers] = useState<Array<{ id: string; name: string; email: string }>>([])
  const [isLoadingUsers, setIsLoadingUsers] = useState(true)
  
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedStages, setSelectedStages] = useState<Set<string>>(new Set(Object.keys(REJECTION_STAGE_LABELS)))
  const [selectedUserId, setSelectedUserId] = useState<string>("all")
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  
  // Column visibility state
  const [visibleColumns, setVisibleColumns] = useState({
    user: true,
    business: true,
    stage: true,
    reason: true,
    score: true,
    aiDecision: true,
    tags: true,
    date: true,
  })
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
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(10)

  useEffect(() => {
    const checkAdmin = async () => {
      if (authLoading) return
      
      if (!user) {
        setIsAdmin(false)
        setIsChecking(false)
        return
      }

      try {
        const adminStatus = await checkIsAdmin()
        setIsAdmin(adminStatus)
      } catch (error) {
        console.error("Error checking admin status:", error)
        setIsAdmin(false)
      } finally {
        setIsChecking(false)
      }
    }

    checkAdmin()
  }, [user, authLoading])

  // Fetch all users who have rejected leads
  useEffect(() => {
    const fetchUsers = async () => {
      if (!isAdmin) return
      
      setIsLoadingUsers(true)
      try {
        const response = await fetch("/api/admin/rejected-leads/users")
        if (response.ok) {
          const users = await response.json()
          console.log(`[Admin Rejected Leads Page] Fetched ${users.length} users for filter:`, users)
          setUniqueUsers(users)
        } else {
          const errorText = await response.text()
          console.error("Error fetching users:", response.status, errorText)
        }
      } catch (error) {
        console.error("Error fetching users:", error)
      } finally {
        setIsLoadingUsers(false)
      }
    }

    if (isAdmin) {
      fetchUsers()
    }
  }, [isAdmin])

  // Calculate stats from ALL rejected leads (not filtered)
  const stats = useMemo(() => {
    if (!rejectedLeads || rejectedLeads.length === 0) return null
    return calculateRejectedLeadsStats(rejectedLeads)
  }, [rejectedLeads])

  // Enhanced search
  const matchesSearch = (lead: RejectedLeadWithDetails, query: string): boolean => {
    if (!query) return true
    const lowerQuery = query.toLowerCase()
    
    return Boolean(
      lead.businessName.toLowerCase().includes(lowerQuery) ||
      (lead.websiteUrl && lead.websiteUrl.toLowerCase().includes(lowerQuery)) ||
      lead.rejectionReason.toLowerCase().includes(lowerQuery) ||
      (lead.notes && lead.notes.toLowerCase().includes(lowerQuery)) ||
      (lead.tags && lead.tags.some(tag => tag.toLowerCase().includes(lowerQuery))) ||
      (lead.userName && lead.userName.toLowerCase().includes(lowerQuery)) ||
      (lead.userEmail && lead.userEmail.toLowerCase().includes(lowerQuery))
    )
  }

  // Filter leads client-side
  const filteredLeads = useMemo(() => {
    let filtered = [...(rejectedLeads || [])]
    
    // Filter by search query
    if (searchQuery.trim()) {
      filtered = filtered.filter(lead => matchesSearch(lead, searchQuery.trim()))
    }
    
    // Filter by selected stages
    filtered = filtered.filter((lead) => selectedStages.has(lead.rejectionStage))
    
    // Filter by user
    if (selectedUserId !== "all") {
      filtered = filtered.filter((lead) => lead.userId === selectedUserId)
    }
    
    return filtered
  }, [rejectedLeads, searchQuery, selectedStages, selectedUserId])

  // Pagination calculations
  const totalLeads = filteredLeads.length
  const totalPages = Math.ceil(totalLeads / rowsPerPage)
  const startIndex = (currentPage - 1) * rowsPerPage
  const endIndex = startIndex + rowsPerPage
  const paginatedLeads = filteredLeads.slice(startIndex, endIndex)
  
  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, selectedStages, selectedUserId, rowsPerPage])

  // Adjust current page if it's out of bounds
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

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
      await fetch(`/api/admin/rejected-leads?id=${leadToDelete}`, {
        method: "DELETE",
      })
      mutate()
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
      await fetch("/api/admin/rejected-leads", {
        method: "DELETE",
      })
      mutate()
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
      await fetch(`/api/admin/rejected-leads?ids=${Array.from(selectedLeads).join(",")}`, {
        method: "DELETE",
      })
      mutate()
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
      await fetch("/api/admin/rejected-leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedLeads), notes: bulkNote }),
      })
      mutate()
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
      const updates = Array.from(selectedLeads).map((id) => {
        const lead = rejectedLeads.find((l) => l.id === id)
        const currentTags = lead?.tags || []
        return { id, tags: [...new Set([...currentTags, bulkTag.trim()])] }
      })
      
      await fetch("/api/admin/rejected-leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedLeads), tags: updates[0]?.tags }),
      })
      
      mutate()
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
      await fetch("/api/admin/rejected-leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: leadId, ...updates }),
      })
      mutate()
      showToast("Changes saved", "success")
    } catch (error) {
      console.error("Error saving changes:", error)
      showToast("Failed to save changes", "error")
    }
  }

  const handleDeleteFromDrawer = async (leadId: string) => {
    try {
      await fetch(`/api/admin/rejected-leads?id=${leadId}`, {
        method: "DELETE",
      })
      mutate()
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

  if (authLoading || isChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="space-y-4">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-10 w-full" />
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!user || !isAdmin) {
    return <UnauthorizedPage />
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

      {/* Stats Cards - Always show if we have data */}
      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2">
                <Ban className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Total / Duplicate</span>
              </div>
              <p className="mt-2 text-2xl font-bold">{stats.total} / {stats.duplicate}</p>
            </CardContent>
          </Card>
          {Object.entries(stats.byStage)
            .filter(([stage]) => stage !== "duplicate") // Exclude duplicate from separate cards
            .map(([stage, count]) => {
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
        <CardContent className="py-6">
          <div className="flex items-center gap-2">
            {/* Search Leads Field */}
            <div className="relative w-[300px]">
              <Input
                placeholder="Search leads..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full"
              />
            </div>

            {/* User Filter */}
            <Select value={selectedUserId} onValueChange={setSelectedUserId} disabled={isLoadingUsers}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder={isLoadingUsers ? "Loading users..." : "All Users"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Users</SelectItem>
                {uniqueUsers.length > 0 ? (
                  uniqueUsers.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.email} - {user.name}
                    </SelectItem>
                  ))
                ) : (
                  <SelectItem value="no-users" disabled>
                    No users found
                  </SelectItem>
                )}
              </SelectContent>
            </Select>

            {/* Stage Filter */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 border-dashed">
                  <div className="flex items-center justify-center h-4 w-4 rounded-full border border-current">
                    <Plus className="h-3 w-3" />
                  </div>
                  Stage
                  {selectedStages.size < Object.keys(REJECTION_STAGE_LABELS).length && (
                    <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                      {selectedStages.size}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64" align="start">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 px-2 py-1.5">
                    <Search className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Stage</span>
                  </div>
                  <div className="space-y-2">
                    {Object.entries(REJECTION_STAGE_LABELS).map(([stage, info]) => {
                      const isChecked = selectedStages.has(stage)
                      const count = (rejectedLeads || []).filter(l => l.rejectionStage === stage).length
                      const StageIcon = info.icon
                      return (
                        <div
                          key={stage}
                          className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-accent cursor-pointer"
                          onClick={() => {
                            const newSet = new Set(selectedStages)
                            if (isChecked) {
                              newSet.delete(stage)
                            } else {
                              newSet.add(stage)
                            }
                            setSelectedStages(newSet)
                          }}
                        >
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={(checked) => {
                              const newSet = new Set(selectedStages)
                              if (checked) {
                                newSet.add(stage)
                              } else {
                                newSet.delete(stage)
                              }
                              setSelectedStages(newSet)
                            }}
                          />
                          <StageIcon className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm flex-1">{info.label}</span>
                          <span className="text-xs text-muted-foreground">{count}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {/* View Button - Column Visibility */}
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
                    checked={visibleColumns.user}
                    onCheckedChange={(checked) =>
                      setVisibleColumns({ ...visibleColumns, user: checked })
                    }
                  >
                    User
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={visibleColumns.business}
                    onCheckedChange={(checked) =>
                      setVisibleColumns({ ...visibleColumns, business: checked })
                    }
                  >
                    Business
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={visibleColumns.stage}
                    onCheckedChange={(checked) =>
                      setVisibleColumns({ ...visibleColumns, stage: checked })
                    }
                  >
                    Stage
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={visibleColumns.reason}
                    onCheckedChange={(checked) =>
                      setVisibleColumns({ ...visibleColumns, reason: checked })
                    }
                  >
                    Rejection Reason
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
                    checked={visibleColumns.aiDecision}
                    onCheckedChange={(checked) =>
                      setVisibleColumns({ ...visibleColumns, aiDecision: checked })
                    }
                  >
                    AI Decision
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
                    checked={visibleColumns.date}
                    onCheckedChange={(checked) =>
                      setVisibleColumns({ ...visibleColumns, date: checked })
                    }
                  >
                    Date
                  </DropdownMenuCheckboxItem>
                </DropdownMenuContent>
              </DropdownMenu>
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
              All rejected leads from all users - analyze rejection patterns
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
          {isError ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <AlertTriangle className="h-12 w-12 text-destructive" />
              <h3 className="mt-4 text-lg font-semibold">Error Loading Rejected Leads</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Failed to fetch rejected leads. Please try refreshing the page.
              </p>
              <Button onClick={handleRefresh} className="mt-4">
                <RefreshCcw className="mr-2 h-4 w-4" />
                Retry
              </Button>
            </div>
          ) : isLoading ? (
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
                {searchQuery || selectedStages.size < Object.keys(REJECTION_STAGE_LABELS).length || selectedUserId !== "all"
                  ? "No leads match your filters"
                  : rejectedLeads.length === 0
                  ? "No rejected leads found in the database"
                  : "Rejected leads from all users will appear here"}
              </p>
              {rejectedLeads.length > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Total leads in database: {rejectedLeads.length} | Filtered: {filteredLeads.length}
                </p>
              )}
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
                    {visibleColumns.user && <TableHead>User</TableHead>}
                    {visibleColumns.business && <TableHead>Business</TableHead>}
                    {visibleColumns.stage && <TableHead>Stage</TableHead>}
                    {visibleColumns.reason && <TableHead>Rejection Reason</TableHead>}
                    {visibleColumns.score && <TableHead>Score</TableHead>}
                    {visibleColumns.aiDecision && <TableHead>AI Decision</TableHead>}
                    {visibleColumns.tags && <TableHead>Tags</TableHead>}
                    {visibleColumns.date && <TableHead>Date</TableHead>}
                    <TableHead className="w-[80px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedLeads.map((lead) => {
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
                        {visibleColumns.user && (
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-medium text-sm">{lead.userName || "Unknown"}</span>
                              <span className="text-xs text-muted-foreground">{lead.userEmail || "Unknown"}</span>
                            </div>
                          </TableCell>
                        )}
                        {visibleColumns.business && (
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
                        )}
                        {visibleColumns.stage && (
                          <TableCell>
                            <Badge variant="outline" className={stageInfo?.color}>
                              <StageIcon className="mr-1 h-3 w-3" />
                              {stageInfo?.label || lead.rejectionStage}
                            </Badge>
                          </TableCell>
                        )}
                        {visibleColumns.reason && (
                          <TableCell>
                            <span className="text-sm text-muted-foreground line-clamp-2 max-w-[200px]">
                              {lead.rejectionReason}
                            </span>
                          </TableCell>
                        )}
                        {visibleColumns.score && (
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
                        )}
                        {visibleColumns.aiDecision && (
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
                        )}
                        {visibleColumns.tags && (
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
                        )}
                        {visibleColumns.date && (
                          <TableCell>
                            <span className="text-sm text-muted-foreground">
                              {formatDate(lead.createdAt)}
                            </span>
                          </TableCell>
                        )}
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
