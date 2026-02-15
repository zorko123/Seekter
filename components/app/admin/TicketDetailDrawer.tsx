"use client"

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { TICKET_TYPE_LABELS, TICKET_STATUS_LABELS, type Ticket } from "@/lib/seekter/ticket-types"
import { HelpCircle, Bug, MessageSquare, Calendar, Mail, User } from "lucide-react"

interface TicketDetailDrawerProps {
  ticket: Ticket | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

function getTypeIcon(type: string) {
  switch (type) {
    case "help":
      return HelpCircle
    case "bug":
      return Bug
    default:
      return MessageSquare
  }
}

export function TicketDetailDrawer({ ticket, open, onOpenChange }: TicketDetailDrawerProps) {
  if (!ticket) return null

  const TypeIcon = getTypeIcon(ticket.type)

  // Format date safely
  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString)
      if (isNaN(date.getTime())) {
        return "Invalid Date"
      }
      return date.toLocaleString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    } catch {
      return "Invalid Date"
    }
  }

  const formatRelativeDate = (dateString: string) => {
    try {
      const date = new Date(dateString)
      if (isNaN(date.getTime())) {
        return ""
      }
      const now = new Date()
      const diffMs = now.getTime() - date.getTime()
      const diffMins = Math.floor(diffMs / 60000)
      const diffHours = Math.floor(diffMs / 3600000)
      const diffDays = Math.floor(diffMs / 86400000)
      
      if (diffMins < 1) return "just now"
      if (diffMins < 60) return `${diffMins} minute${diffMins !== 1 ? "s" : ""} ago`
      if (diffHours < 24) return `${diffHours} hour${diffHours !== 1 ? "s" : ""} ago`
      if (diffDays < 7) return `${diffDays} day${diffDays !== 1 ? "s" : ""} ago`
      return formatDate(dateString)
    } catch {
      return ""
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg pl-6 pr-6">
        <SheetHeader>
          <div className="flex items-center gap-3">
            <TypeIcon className="h-5 w-5" />
            <SheetTitle className="text-2xl">{ticket.subject}</SheetTitle>
            <Badge variant="outline" className="capitalize">
              {TICKET_STATUS_LABELS[ticket.status]}
            </Badge>
          </div>
          <SheetDescription>
            <div className="flex items-center gap-2 mt-2">
              <Badge variant="secondary">{TICKET_TYPE_LABELS[ticket.type]}</Badge>
              <span className="text-muted-foreground">•</span>
              <span className="text-sm text-muted-foreground">
                Created {formatRelativeDate(ticket.createdAt)}
              </span>
            </div>
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* User Information */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              User Information
            </h3>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{ticket.userName || "Unknown User"}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{ticket.userEmail || "No email"}</span>
              </div>
            </div>
          </div>

          {/* Ticket Details */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Description
            </h3>
            <div className="rounded-lg border bg-muted/50 p-4">
              <p className="text-sm whitespace-pre-wrap">{ticket.description || "No description provided."}</p>
            </div>
          </div>

          {/* Timestamps */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Timeline
            </h3>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Created:</span>
                <span>{formatDate(ticket.createdAt)}</span>
              </div>
              {ticket.updatedAt && ticket.updatedAt !== ticket.createdAt && (
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Last updated:</span>
                  <span>{formatDate(ticket.updatedAt)}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
