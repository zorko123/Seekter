"use client"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Globe, Users, ExternalLink, Sparkles } from "lucide-react"
import type { Lead } from "@/lib/seekter/types"

function cleanUrl(url: string): string {
  try {
    const urlObj = new URL(url)
    return `${urlObj.protocol}//${urlObj.hostname}`
  } catch {
    const match = url.match(/https?:\/\/([^/]+)/)
    if (match) return `${url.startsWith("https") ? "https" : "http"}://${match[1]}`
    return url
  }
}

function truncateUrl(url: string, maxLength = 50): string {
  if (url.length <= maxLength) return url
  return url.substring(0, maxLength) + "..."
}

interface LeadsTablePublicProps {
  leads: Lead[]
  title?: string
  description?: string
}

export function LeadsTablePublic({
  leads,
  title = "Leads",
  description,
}: LeadsTablePublicProps) {
  if (leads.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <p className="text-muted-foreground">No leads in this run.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="flex flex-col overflow-hidden">
      <CardHeader className="flex-shrink-0">
        <CardTitle>{title} ({leads.length})</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden">
        <div className="overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Business</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Score</TableHead>
                <TableHead>AI Status</TableHead>
                <TableHead>Tags</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leads.map((lead) => (
                <TableRow key={lead.id}>
                  <TableCell className="font-medium">
                    {lead.businessName}
                    <div className="text-xs text-muted-foreground">{lead.category}</div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {lead.source === "website" ? (
                        <>
                          <Globe className="h-4 w-4 shrink-0" />
                          {"websiteUrl" in lead && lead.websiteUrl && (
                            <a
                              href={cleanUrl(lead.websiteUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm text-primary hover:underline flex items-center gap-1"
                            >
                              {truncateUrl(cleanUrl(lead.websiteUrl))}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </>
                      ) : (
                        <>
                          <Users className="h-4 w-4 shrink-0" />
                          {"website" in lead && lead.website ? (
                            <a
                              href={cleanUrl(lead.website)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm text-primary hover:underline flex items-center gap-1"
                            >
                              {truncateUrl(cleanUrl(lead.website))}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <Badge variant="secondary">No Website</Badge>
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
                        (lead.status || "new") === "new"
                          ? "default"
                          : (lead.status || "new") === "contacted"
                            ? "secondary"
                            : "outline"
                      }
                    >
                      {(lead.status || "new").replace(/-/g, " ")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {(lead as any).confidenceScore != null || (lead as any).opportunityScore != null ? (
                      <Badge variant="secondary">
                        {(lead as any).confidenceScore ?? (lead as any).opportunityScore}!
                      </Badge>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    {(lead as any).aiVerified ? (
                      <Badge variant="default" className="bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20">
                        <Sparkles className="mr-1 h-3 w-3" />
                        AI Verified
                      </Badge>
                    ) : (lead as any).aiDecision === "PASS" ? (
                      <Badge variant="secondary">AI Pass</Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {lead.tags && lead.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {lead.tags.map((tag) => (
                          <Badge key={tag} variant="outline" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
