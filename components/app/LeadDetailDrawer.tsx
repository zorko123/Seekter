"use client"

import { useState, useEffect } from "react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"
import { Globe, Users, ExternalLink, Star, Phone, Mail, MapPin, Tag, X, Trash2, CheckCircle2, Sparkles, BarChart3, Info } from "lucide-react"
import type { Lead, LeadStatus } from "@/lib/seekter/types"

interface LeadDetailDrawerProps {
  lead: Lead | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaveChanges?: (leadId: string, updates: { status?: LeadStatus; notes?: string; tags?: string[] }) => Promise<void>
  onDelete?: (leadId: string) => Promise<void>
}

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

export function LeadDetailDrawer({
  lead,
  open,
  onOpenChange,
  onSaveChanges,
  onDelete,
}: LeadDetailDrawerProps) {
  const [localStatus, setLocalStatus] = useState<LeadStatus>("new")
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
      setLocalStatus(lead.status || "new")
      setLocalNotes(lead.notes || "")
      setLocalTags(lead.tags || [])
    }
  }, [lead])

  if (!lead) return null

  const isWebsiteLead = lead.source === "website"
  const hasChanges =
    localStatus !== (lead.status || "new") ||
    localNotes !== (lead.notes || "") ||
    JSON.stringify(localTags.sort()) !== JSON.stringify((lead.tags || []).sort())

  const handleSaveChanges = async () => {
    if (!onSaveChanges || !hasChanges) return
    
    setIsSaving(true)
    try {
      await onSaveChanges(lead.id, {
        status: localStatus,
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

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg pl-6 pr-6">
        <SheetHeader>
          <div className="flex items-center gap-3">
            {isWebsiteLead ? (
              <Globe className="h-6 w-6 text-primary" />
            ) : (
              <Users className="h-6 w-6 text-primary" />
            )}
            <div className="flex-1">
              <SheetTitle>{lead.businessName}</SheetTitle>
              <SheetDescription>{lead.category}</SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* AI Verification Status */}
          {lead.aiVerified && (
            <div className="flex items-center gap-2 rounded-lg bg-green-500/10 p-3 border border-green-500/20">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <div className="flex-1">
                <span className="font-medium text-green-600">AI Verified Lead</span>
                {lead.aiConfidence !== undefined && lead.aiConfidence !== null ? (
                  <p className="text-xs text-muted-foreground mt-1">
                    This lead has been verified by AI with {Math.round((lead.aiConfidence / 10) * 100)}% confidence
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground mt-1">
                    This lead has been verified by AI with a confidence score of {Math.min(100, lead.confidenceScore || lead.opportunityScore || 0)}/100
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Confidence Score & Tier */}
          {(lead.confidenceScore || lead.opportunityScore) && (
            <div>
              <Label className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4" />
                Confidence Score
              </Label>
              <div className="mt-2 flex items-center gap-2">
                <Badge
                  variant={
                    (lead.confidenceScore || lead.opportunityScore || 0) >= 90
                      ? "default"
                      : (lead.confidenceScore || lead.opportunityScore || 0) >= 70
                      ? "secondary"
                      : "outline"
                  }
                  className="text-lg"
                >
                  {Math.min(100, lead.confidenceScore || lead.opportunityScore || 0)} / 100
                </Badge>
                {lead.confidenceTier && (
                  <Badge
                    variant="outline"
                    className={
                      lead.confidenceTier === "high"
                        ? "bg-green-500/10 text-green-600 border-green-500/20"
                        : lead.confidenceTier === "medium"
                        ? "bg-yellow-500/10 text-yellow-600 border-yellow-500/20"
                        : "bg-orange-500/10 text-orange-600 border-orange-500/20"
                    }
                  >
                    {lead.confidenceTier.charAt(0).toUpperCase() + lead.confidenceTier.slice(1)} Confidence
                  </Badge>
                )}
              </div>
            </div>
          )}

          {/* AI Decision Details */}
          {lead.aiDecision && (
            <div>
              <Label className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                AI Assessment
              </Label>
              <div className="mt-2 space-y-2">
                <div className="flex items-center gap-2">
                  <Badge
                    variant={lead.aiDecision === "PASS" ? "secondary" : "destructive"}
                  >
                    {lead.aiDecision}
                  </Badge>
                  {lead.aiConfidence !== undefined && lead.aiConfidence !== null && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="flex items-center gap-1 cursor-help">
                            <span className="text-sm font-medium">
                              {Math.round((lead.aiConfidence / 10) * 100)}%
                            </span>
                            <span className="text-sm text-muted-foreground">
                              ({lead.aiConfidence} out of 10)
                            </span>
                            <Info className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="right" className="max-w-xs !py-3">
                          <div className="space-y-2">
                            <p className="font-semibold">AI Confidence Score</p>
                            <div className="text-sm space-y-1">
                              {lead.source === "website" ? (
                                <>
                                  <p><strong>7-10:</strong> High confidence - Good potential lead (needs web services)</p>
                                  <p><strong>4-6:</strong> Medium confidence - Moderate potential lead</p>
                                  <p><strong>1-3:</strong> Low confidence - Weak potential lead (already has good website)</p>
                                </>
                              ) : (
                                <>
                                  <p><strong>7-10:</strong> High confidence - Strong potential client for web design/development services</p>
                                  <p><strong>4-6:</strong> Medium confidence - Moderate potential client with opportunity for improvement</p>
                                  <p><strong>1-3:</strong> Low confidence - Limited potential (already well-established online presence)</p>
                                </>
                              )}
                              <p className="text-xs text-background/80 mt-2">
                                Higher confidence means we're more certain about the lead's potential.
                              </p>
                            </div>
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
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

          {/* Scoring Breakdown */}
          {lead.scoringBreakdown && (
            <div>
              <Label>Scoring Breakdown</Label>
              <div className="mt-2 space-y-1 text-sm">
                {lead.source === "website" && "domainTldCheck" in lead.scoringBreakdown && (
                  <>
                    {lead.scoringBreakdown.domainTldCheck > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Domain & TLD Check</span>
                        <span className="font-medium text-green-600">+{lead.scoringBreakdown.domainTldCheck}</span>
                      </div>
                    )}
                    {lead.scoringBreakdown.cleanHomepageUrl > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Clean Homepage URL</span>
                        <span className="font-medium text-green-600">+{lead.scoringBreakdown.cleanHomepageUrl}</span>
                      </div>
                    )}
                    {lead.scoringBreakdown.htmlFetched > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">HTML Fetched</span>
                        <span className="font-medium text-green-600">+{lead.scoringBreakdown.htmlFetched}</span>
                      </div>
                    )}
                    {lead.scoringBreakdown.commercialCtas > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Commercial CTAs</span>
                        <span className="font-medium text-green-600">+{lead.scoringBreakdown.commercialCtas}</span>
                      </div>
                    )}
                    {lead.scoringBreakdown.businessIdentity > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Business Identity</span>
                        <span className="font-medium text-green-600">+{lead.scoringBreakdown.businessIdentity}</span>
                      </div>
                    )}
                    {lead.scoringBreakdown.cmsDetected > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">CMS Detected</span>
                        <span className="font-medium text-green-600">+{lead.scoringBreakdown.cmsDetected}</span>
                      </div>
                    )}
                    {lead.scoringBreakdown.performanceOk > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Performance OK</span>
                        <span className="font-medium text-green-600">+{lead.scoringBreakdown.performanceOk}</span>
                      </div>
                    )}
                  </>
                )}
                {lead.source === "no-website" && "baseScore" in lead.scoringBreakdown && (
                  <>
                    {lead.scoringBreakdown.baseScore > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Base Score</span>
                        <span className="font-medium text-green-600">+{lead.scoringBreakdown.baseScore}</span>
                      </div>
                    )}
                    {lead.scoringBreakdown.reviewsBonus > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Reviews Bonus</span>
                        <span className="font-medium text-green-600">+{lead.scoringBreakdown.reviewsBonus}</span>
                      </div>
                    )}
                    {lead.scoringBreakdown.ratingBonus > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Rating Bonus</span>
                        <span className="font-medium text-green-600">+{lead.scoringBreakdown.ratingBonus}</span>
                      </div>
                    )}
                    {lead.scoringBreakdown.contactBonus > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Contact Info</span>
                        <span className="font-medium text-green-600">+{lead.scoringBreakdown.contactBonus}</span>
                      </div>
                    )}
                    {lead.scoringBreakdown.onlinePresenceBonus > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Online Presence</span>
                        <span className="font-medium text-green-600">+{lead.scoringBreakdown.onlinePresenceBonus}</span>
                      </div>
                    )}
                  </>
                )}
                {lead.scoringBreakdown.aiDecision > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">AI Verified</span>
                    <span className="font-medium text-green-600">+{lead.scoringBreakdown.aiDecision}</span>
                  </div>
                )}
                <Separator className="my-2" />
                <div className="flex justify-between font-medium">
                  <span>Total Score</span>
                  <span>{Math.min(100, lead.scoringBreakdown.total)}/100</span>
                </div>
              </div>
            </div>
          )}

          <Separator />

          {/* Contact Information */}
          <div>
            <h3 className="mb-3 font-semibold">Contact Information</h3>
            <div className="space-y-3">
              {lead.phone && (
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{lead.phone}</span>
                  </div>
                  {/* Show additional phones if available */}
                  {lead.additionalPhones && lead.additionalPhones.length > 0 && (
                    <>
                      {lead.additionalPhones.map((phone, index) => (
                        <div key={index} className="flex items-center gap-2 ml-6">
                          <Phone className="h-4 w-4 text-muted-foreground opacity-50" />
                          <span className="text-sm text-muted-foreground">{phone}</span>
                        </div>
                      ))}
                    </>
                  )}
                  {/* Show phone from snippet if different (backward compatibility) */}
                  {lead.phoneFromSnippet && 
                   !lead.additionalPhones?.includes(lead.phoneFromSnippet) &&
                   lead.phoneFromSnippet !== lead.phone && (
                    <div className="flex items-center gap-2 ml-6">
                      <Phone className="h-4 w-4 text-muted-foreground opacity-50" />
                      <span className="text-sm text-muted-foreground">{lead.phoneFromSnippet}</span>
                      <span className="text-xs text-muted-foreground">(from Google snippet)</span>
                    </div>
                  )}
                </div>
              )}
              {lead.email && (
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{lead.email}</span>
                  </div>
                  {lead.emailFromSnippet && (
                    <div className="flex items-center gap-2 ml-6">
                      <Mail className="h-4 w-4 text-muted-foreground opacity-50" />
                      <span className="text-sm text-muted-foreground">{lead.emailFromSnippet}</span>
                      <span className="text-xs text-muted-foreground">(from Google snippet)</span>
                    </div>
                  )}
                </div>
              )}
              {/* For website leads, show location (city) - not clickable as it's just city name */}
              {isWebsiteLead && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{lead.location}</span>
                </div>
              )}
              {/* Show website URL for website leads */}
              {isWebsiteLead && lead.websiteUrl && (
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-muted-foreground" />
                  <a
                    href={lead.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-sm text-primary hover:underline"
                  >
                    {cleanUrl(lead.websiteUrl)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
              {/* Show online presence for client leads (no-website leads) */}
              {!isWebsiteLead && ("website" in lead && lead.website) && (
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-muted-foreground" />
                  <a
                    href={lead.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-sm text-primary hover:underline"
                  >
                    {cleanUrl(lead.website)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
              {!isWebsiteLead && "address" in lead && lead.address && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lead.address)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-sm text-primary hover:underline"
                  >
                    <span>{lead.address}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* Website-specific details */}
          {isWebsiteLead && (
            <>
              <div>
                <h3 className="mb-3 font-semibold">Website Details</h3>
                <div className="space-y-2">
                  <div>
                    <Label className="text-xs text-muted-foreground">Platform</Label>
                    <div className="mt-1">
                      <Badge variant="outline">{lead.platform}</Badge>
                    </div>
                  </div>
                  
                  {/* Technologies */}
                  {lead.technologies && (
                    <>
                      {lead.technologies.hosting && lead.technologies.hosting.length > 0 && (
                        <div>
                          <Label className="text-xs text-muted-foreground">Hosting</Label>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {lead.technologies.hosting.map((tech, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {tech.name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                      {lead.technologies.analytics && lead.technologies.analytics.length > 0 && (
                        <div>
                          <Label className="text-xs text-muted-foreground">Analytics</Label>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {lead.technologies.analytics.map((tech, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {tech.name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                      {lead.technologies.marketing && lead.technologies.marketing.length > 0 && (
                        <div>
                          <Label className="text-xs text-muted-foreground">Marketing</Label>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {lead.technologies.marketing.map((tech, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {tech.name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                      {lead.technologies.ecommerce && lead.technologies.ecommerce.length > 0 && (
                        <div>
                          <Label className="text-xs text-muted-foreground">Ecommerce</Label>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {lead.technologies.ecommerce.map((tech, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {tech.name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                  
                  {lead.qualitySignals && (
                    <div>
                      <Label className="text-xs text-muted-foreground">Quality Signals</Label>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {lead.qualitySignals.hasMetaDescription && (
                          <Badge variant="secondary" className="text-xs">
                            Meta Description
                          </Badge>
                        )}
                        {lead.qualitySignals.hasOpenGraph && (
                          <Badge variant="secondary" className="text-xs">
                            Open Graph
                          </Badge>
                        )}
                        {lead.qualitySignals.mobileFriendly && (
                          <Badge variant="secondary" className="text-xs">
                            Mobile Friendly
                          </Badge>
                        )}
                        {lead.qualitySignals.loadSpeed && (
                          <Badge variant="secondary" className="text-xs">
                            Load: {lead.qualitySignals.loadSpeed}
                          </Badge>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <Separator />
            </>
          )}

          {/* No-website specific details */}
          {!isWebsiteLead && (
            <>
              {("reviewsCount" in lead && lead.reviewsCount) ||
              ("rating" in lead && lead.rating) ? (
                <>
                  <div>
                    <h3 className="mb-3 font-semibold">Business Details</h3>
                    <div className="space-y-2">
                      {lead.rating && (
                        <div className="flex items-center gap-2">
                          <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                          <span className="text-sm font-medium">{lead.rating}</span>
                          {lead.reviewsCount && (
                            <span className="text-sm text-muted-foreground">
                              ({lead.reviewsCount} reviews)
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <Separator />
                </>
              ) : null}
            </>
          )}

          {/* Status */}
          <div>
            <Label>Status</Label>
            <Select
              value={localStatus}
              onValueChange={(v) => setLocalStatus(v as LeadStatus)}
            >
              <SelectTrigger className="mt-2">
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
                  <DialogDescription>Enter a tag name to add to this lead</DialogDescription>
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
              placeholder="Add notes about this lead..."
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
            <Button variant="outline">Export</Button>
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
          title="Delete Lead"
          description="Are you sure you want to delete this lead? This action cannot be undone."
          confirmText="Delete"
          onConfirm={handleDelete}
          isLoading={isDeleting}
        />
      </SheetContent>
    </Sheet>
  )
}

