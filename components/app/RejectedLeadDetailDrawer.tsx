"use client"

import { useState, useEffect } from "react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"
import { 
  Globe, 
  ExternalLink, 
  Tag, 
  X, 
  Trash2, 
  Ban,
  User,
  Mail,
  Search,
  MapPin,
  FileText,
  Sparkles,
  BarChart3,
  Calendar
} from "lucide-react"

// Rejection stage info
const REJECTION_STAGE_INFO: Record<string, { label: string; color: string }> = {
  url_filter: { label: "URL Filter", color: "bg-blue-500/10 text-blue-600 border-blue-500/20" },
  html_filter: { label: "HTML Filter", color: "bg-orange-500/10 text-orange-600 border-orange-500/20" },
  contact_filter: { label: "Contact Filter", color: "bg-purple-500/10 text-purple-600 border-purple-500/20" },
  ai_filter: { label: "AI Filter", color: "bg-pink-500/10 text-pink-600 border-pink-500/20" },
  score_filter: { label: "Score Filter", color: "bg-red-500/10 text-red-600 border-red-500/20" },
}

export interface RejectedLeadDetail {
  id: string
  source: string
  businessName: string
  websiteUrl?: string
  rejectionReason: string
  rejectionStage: string
  confidenceScore?: number
  aiDecision?: string
  aiReason?: string
  aiConfidence?: number
  notes?: string
  tags?: string[]
  searchNiche?: string
  searchCity?: string
  userId?: string
  userEmail?: string
  createdAt: string
}

interface RejectedLeadDetailDrawerProps {
  lead: RejectedLeadDetail | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaveChanges?: (leadId: string, updates: { notes?: string; tags?: string[] }) => Promise<void>
  onDelete?: (leadId: string) => Promise<void>
}

export function RejectedLeadDetailDrawer({
  lead,
  open,
  onOpenChange,
  onSaveChanges,
  onDelete,
}: RejectedLeadDetailDrawerProps) {
  const [localNotes, setLocalNotes] = useState("")
  const [localTags, setLocalTags] = useState<string[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [isAddTagDialogOpen, setIsAddTagDialogOpen] = useState(false)
  const [newTag, setNewTag] = useState("")
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  // Reset local state when lead changes
  useEffect(() => {
    if (lead) {
      setLocalNotes(lead.notes || "")
      setLocalTags(lead.tags || [])
    }
  }, [lead])

  if (!lead) return null

  const hasChanges =
    localNotes !== (lead.notes || "") ||
    JSON.stringify(localTags.sort()) !== JSON.stringify((lead.tags || []).sort())

  const handleSaveChanges = async () => {
    if (!onSaveChanges || !hasChanges) return
    
    setIsSaving(true)
    try {
      await onSaveChanges(lead.id, {
        notes: localNotes,
        tags: localTags,
      })
    } catch (error) {
      console.error("Failed to save changes:", error)
    } finally {
      setIsSaving(false)
    }
  }

  const handleAddTag = () => {
    if (newTag.trim() && !localTags.includes(newTag.trim())) {
      setLocalTags([...localTags, newTag.trim()])
      setNewTag("")
      setIsAddTagDialogOpen(false)
    }
  }

  const handleRemoveTag = (tagToRemove: string) => {
    setLocalTags(localTags.filter((tag) => tag !== tagToRemove))
  }

  const handleDelete = async () => {
    if (!onDelete) return
    
    setIsDeleting(true)
    try {
      await onDelete(lead.id)
      onOpenChange(false)
    } catch (error) {
      console.error("Failed to delete lead:", error)
    } finally {
      setIsDeleting(false)
      setDeleteConfirmOpen(false)
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const stageInfo = REJECTION_STAGE_INFO[lead.rejectionStage] || { 
    label: lead.rejectionStage, 
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20" 
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg pl-6 pr-6">
        <SheetHeader>
          <div className="flex items-center gap-3">
            <Ban className="h-6 w-6 text-destructive" />
            <div className="flex-1">
              <SheetTitle>{lead.businessName}</SheetTitle>
              <SheetDescription>Rejected Lead</SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Rejection Status */}
          <div className="rounded-lg bg-destructive/10 p-3 border border-destructive/20">
            <div className="flex items-center gap-2 mb-2">
              <Ban className="h-4 w-4 text-destructive" />
              <span className="font-medium text-destructive">Rejected</span>
              <Badge variant="outline" className={stageInfo.color}>
                {stageInfo.label}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">{lead.rejectionReason}</p>
          </div>

          {/* Website URL */}
          {lead.websiteUrl && (
            <div>
              <Label className="flex items-center gap-2">
                <Globe className="h-4 w-4" />
                Website
              </Label>
              <a
                href={lead.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 flex items-center gap-1 text-sm text-primary hover:underline"
              >
                {lead.websiteUrl}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}

          {/* Confidence Score */}
          {lead.confidenceScore !== undefined && lead.confidenceScore !== null && (
            <div>
              <Label className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4" />
                Confidence Score
              </Label>
              <div className="mt-1">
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
              </div>
            </div>
          )}

          {/* AI Decision */}
          {lead.aiDecision && (
            <div>
              <Label className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                AI Assessment
              </Label>
              <div className="mt-1 space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant={lead.aiDecision === "PASS" ? "secondary" : "destructive"}>
                    {lead.aiDecision}
                  </Badge>
                  {lead.aiConfidence !== undefined && lead.aiConfidence !== null && (
                    <span className="text-sm text-muted-foreground">
                      ({Math.round((lead.aiConfidence / 10) * 100)}% confidence)
                    </span>
                  )}
                </div>
                {lead.aiReason && (
                  <p className="text-sm text-muted-foreground rounded-md bg-muted p-2">
                    {lead.aiReason}
                  </p>
                )}
              </div>
            </div>
          )}

          <Separator />

          {/* Search Context */}
          <div>
            <h3 className="mb-3 font-semibold flex items-center gap-2">
              <Search className="h-4 w-4" />
              Search Context
            </h3>
            <div className="space-y-2 text-sm">
              {lead.searchNiche && (
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Niche/Industry:</span>
                  <span className="font-medium">{lead.searchNiche}</span>
                </div>
              )}
              {lead.searchCity && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">City:</span>
                  <span className="font-medium">{lead.searchCity}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Rejected at:</span>
                <span className="font-medium">{formatDate(lead.createdAt)}</span>
              </div>
            </div>
          </div>

          <Separator />

          {/* User Info */}
          <div>
            <h3 className="mb-3 font-semibold flex items-center gap-2">
              <User className="h-4 w-4" />
              User Info
            </h3>
            <div className="space-y-2 text-sm">
              {lead.userEmail && (
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Email:</span>
                  <span className="font-medium">{lead.userEmail}</span>
                </div>
              )}
              {lead.userId && (
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">User ID:</span>
                  <span className="font-mono text-xs">{lead.userId}</span>
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* Tags */}
          <div>
            <Label>Tags</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {localTags.map((tag) => (
                <Badge key={tag} variant="outline" className="flex items-center gap-1">
                  {tag}
                  <button
                    onClick={() => handleRemoveTag(tag)}
                    className="ml-1 rounded-full hover:bg-muted"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
            <Dialog open={isAddTagDialogOpen} onOpenChange={setIsAddTagDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="mt-2">
                  <Tag className="mr-2 h-4 w-4" />
                  Add Tag
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Tag</DialogTitle>
                  <DialogDescription>Enter a tag name to add to this rejected lead</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <Input
                    placeholder="Tag name"
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        handleAddTag()
                      }
                    }}
                  />
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsAddTagDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleAddTag} disabled={!newTag.trim() || localTags.includes(newTag.trim())}>
                    Add
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <Separator />

          {/* Notes */}
          <div>
            <Label>Notes</Label>
            <Textarea
              placeholder="Add notes about this rejected lead..."
              value={localNotes}
              onChange={(e) => setLocalNotes(e.target.value)}
              className="mt-2 min-h-[120px]"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-4 mb-6">
            <Button
              className="flex-1"
              onClick={handleSaveChanges}
              disabled={!hasChanges || isSaving}
            >
              {isSaving ? "Saving..." : "Save Changes"}
            </Button>
            {onDelete && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => setDeleteConfirmOpen(true)}
                title="Delete Lead"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        <ConfirmDialog
          open={deleteConfirmOpen}
          onOpenChange={setDeleteConfirmOpen}
          title="Delete Rejected Lead"
          description="Are you sure you want to delete this rejected lead? This action cannot be undone."
          confirmText="Delete"
          onConfirm={handleDelete}
          isLoading={isDeleting}
        />
      </SheetContent>
    </Sheet>
  )
}

