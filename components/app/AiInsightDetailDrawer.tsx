"use client"

import { useState, useEffect } from "react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Copy, Trash2, Globe, Users, Phone, Mail, MapPin, ExternalLink, Star, Facebook, Instagram, Twitter, Linkedin } from "lucide-react"
import { showToast } from "@/lib/utils/toast"
import { fetchLeadById } from "@/lib/api/leads"
import type { AiInsight, Lead } from "@/lib/seekter/types"

interface AiInsightDetailDrawerProps {
  insight: AiInsight | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDelete?: (insightId: string) => Promise<void>
  isDeleting?: boolean
}

// Clean string - remove JSON artifacts like quotes, colons, brackets
function cleanString(str: string): string {
  if (!str) return ""
  let cleaned = String(str).trim()
  
  // Apply cleaning multiple times to catch nested issues
  for (let i = 0; i < 5; i++) {
    const before = cleaned
    
    // Remove leading ": " if present (can be multiple)
    while (cleaned.startsWith(": ")) {
      cleaned = cleaned.slice(2).trim()
    }
    
    // Remove leading quotes (single or double) - even without trailing quotes
    while (cleaned.startsWith('"') || cleaned.startsWith("'")) {
      cleaned = cleaned.slice(1).trim()
    }
    
    // Remove trailing quotes (single or double) - even without leading quotes
    while (cleaned.endsWith('"') || cleaned.endsWith("'")) {
      cleaned = cleaned.slice(0, -1).trim()
    }
    
    // Remove trailing comma if present
    while (cleaned.endsWith(",")) {
      cleaned = cleaned.slice(0, -1).trim()
    }
    
    // Remove JSON array artifacts
    cleaned = cleaned.replace(/^Signals":\s*\[?\s*/i, "")
    cleaned = cleaned.replace(/^Points":\s*\[?\s*/i, "")
    cleaned = cleaned.replace(/\s*\]\s*,?\s*$/g, "")
    
    // If no changes, break early
    if (cleaned === before) break
  }
  
  return cleaned.trim()
}

// Clean URL to show only base domain
function cleanUrl(url: string): string {
  if (!url) return ""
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

export function AiInsightDetailDrawer({
  insight,
  open,
  onOpenChange,
  onDelete,
  isDeleting = false,
}: AiInsightDetailDrawerProps) {
  const [lead, setLead] = useState<Lead | null>(null)
  const [isLoadingLead, setIsLoadingLead] = useState(false)

  useEffect(() => {
    if (insight && open) {
      // Reset lead immediately when insight changes to avoid showing stale data
      setLead(null)
      setIsLoadingLead(true)
      fetchLeadById(insight.leadId)
        .then(setLead)
        .catch((error) => {
          console.error("Failed to fetch lead:", error)
          setLead(null)
        })
        .finally(() => setIsLoadingLead(false))
    } else {
      // Clear lead when drawer closes
      setLead(null)
    }
  }, [insight?.id, insight?.leadId, open])

  if (!insight) return null

  // Clean strings more aggressively - apply multiple times to catch nested issues
  const cleanStringMultiple = (str: string): string => {
    let result = str
    for (let i = 0; i < 5; i++) { // Apply cleaning up to 5 times
      const cleaned = cleanString(result)
      if (cleaned === result) break // No more changes
      result = cleaned
    }
    return result
  }
  
  const cleanedSummary = cleanStringMultiple(insight.summary || "")
  const cleanedWhatToPitch = cleanStringMultiple(insight.whatToPitch || "")
  const cleanedUrgencySignals = (insight.urgencySignals || []).map(s => cleanStringMultiple(String(s))).filter(Boolean)
  const cleanedTalkingPoints = (insight.talkingPoints || []).map(p => cleanStringMultiple(String(p))).filter(Boolean)

  const handleCopySummary = () => {
    navigator.clipboard.writeText(cleanedSummary)
    showToast("Summary copied to clipboard", "success")
  }

  const handleDelete = async () => {
    if (onDelete && !isDeleting) {
      await onDelete(insight.id)
    }
  }

  // Get social media from online presence
  const socialMedia = lead && lead.source === "client" && "onlinePresence" in lead
    ? lead.onlinePresence?.details?.filter(d => 
        ["Facebook", "Instagram", "Twitter", "LinkedIn"].includes(d)
      ) || []
    : []

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto pl-6 pr-6">
        <SheetHeader>
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <SheetTitle className="text-xl">{insight.leadName || "Unknown Lead"}</SheetTitle>
              <div className="flex items-center gap-2 mt-2">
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
            </div>
          </div>
          <SheetDescription className="mt-4 text-base">
            {cleanedSummary || insight.summary}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Contact & Business Info */}
          {lead && (
            <>
              <div className="grid gap-3">
                {lead.phone && (
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">{lead.phone}</span>
                  </div>
                )}
                {lead.email && (
                  <div className="flex items-center gap-2 text-sm">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">{lead.email}</span>
                  </div>
                )}
                {lead.source === "website" && "websiteUrl" in lead && lead.websiteUrl && (
                  <div className="flex items-center gap-2 text-sm">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    <a 
                      href={cleanUrl(lead.websiteUrl)} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary hover:underline flex items-center gap-1"
                    >
                      {cleanUrl(lead.websiteUrl)}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
                {lead.source === "client" && "website" in lead && lead.website && (
                  <div className="flex items-center gap-2 text-sm">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    <a 
                      href={cleanUrl(lead.website)} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary hover:underline flex items-center gap-1"
                    >
                      {cleanUrl(lead.website)}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
                {lead.source === "client" && "address" in lead && lead.address && (
                  <div className="flex items-start gap-2 text-sm">
                    <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                    <span className="text-muted-foreground">{lead.address}</span>
                  </div>
                )}
                {lead.source === "client" && "reviewsCount" in lead && lead.reviewsCount && (
                  <div className="flex items-center gap-2 text-sm">
                    <Star className="h-4 w-4 text-muted-foreground fill-yellow-500 text-yellow-500" />
                    <span className="text-muted-foreground">
                      {lead.rating ? `${lead.rating.toFixed(1)}` : "N/A"} rating
                      {lead.reviewsCount ? ` (${lead.reviewsCount} reviews)` : ""}
                    </span>
                  </div>
                )}
                {socialMedia.length > 0 && (
                  <div className="flex items-center gap-2 text-sm">
                    <div className="flex items-center gap-2">
                      {socialMedia.includes("Facebook") && <Facebook className="h-4 w-4 text-blue-500" />}
                      {socialMedia.includes("Instagram") && <Instagram className="h-4 w-4 text-pink-500" />}
                      {socialMedia.includes("Twitter") && <Twitter className="h-4 w-4 text-blue-400" />}
                      {socialMedia.includes("LinkedIn") && <Linkedin className="h-4 w-4 text-blue-600" />}
                    </div>
                    <span className="text-muted-foreground text-xs">
                      {socialMedia.join(", ")}
                    </span>
                  </div>
                )}
              </div>
              <Separator />
            </>
          )}

          <div>
            <h4 className="mb-3 text-sm font-semibold">What to Pitch</h4>
            <p className="text-sm text-muted-foreground leading-relaxed break-words">
              {cleanedWhatToPitch}
            </p>
          </div>

          <Separator />

          <div>
            <h4 className="mb-3 text-sm font-semibold">Urgency Signals</h4>
            {cleanedUrgencySignals.length > 0 ? (
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableBody>
                    {cleanedUrgencySignals.map((signal, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="text-sm text-muted-foreground break-words leading-relaxed">
                          {signal}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <span className="text-sm text-muted-foreground">No urgency signals identified</span>
            )}
          </div>

          <Separator />

          <div>
            <h4 className="mb-3 text-sm font-semibold">Talking Points</h4>
            {cleanedTalkingPoints.length > 0 ? (
              <ul className="space-y-3 text-sm text-muted-foreground">
                {cleanedTalkingPoints.map((point, idx) => (
                  <li key={idx} className="flex gap-3">
                    <span className="text-primary shrink-0 mt-0.5">•</span>
                    <span className="leading-relaxed break-words">{point}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-sm text-muted-foreground">No talking points available</span>
            )}
          </div>

          <Separator />

          <div className="flex gap-2 pt-2 pb-6">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={handleCopySummary}
            >
              <Copy className="mr-2 h-4 w-4" />
              Copy Summary
            </Button>
            {onDelete && (
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={handleDelete}
                disabled={isDeleting}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {isDeleting ? "Deleting..." : "Delete Insight"}
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
