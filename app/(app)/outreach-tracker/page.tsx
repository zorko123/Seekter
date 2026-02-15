"use client"

import { useState } from "react"
import { MessageSquare, Plus, Calendar, Phone, Mail, Share2, Pencil, Trash2, CheckSquare } from "lucide-react"
import { Button } from "@/components/ui/button"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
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
import { fetchOutreachEvents, createOutreachEvent, updateOutreachEvent, deleteOutreachEvent, bulkDeleteOutreachEvents } from "@/lib/api/outreach"
import { fetchLeads } from "@/lib/api/leads"
import { showToast } from "@/lib/utils/toast"
import { useEffect } from "react"
import type { OutreachEvent, OutreachChannel, Lead } from "@/lib/seekter/types"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"
import { Checkbox } from "@/components/ui/checkbox"
import { ScrollArea } from "@/components/ui/scroll-area"

export default function OutreachTrackerPage() {
  const [outreach, setOutreach] = useState<OutreachEvent[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const channelIcons = {
    email: Mail,
    phone: Phone,
    socials: Share2,
    other: MessageSquare,
  }

  const outcomeColors: Record<string, string> = {
    "no-response": "secondary",
    interested: "default",
    "not-interested": "destructive",
    scheduled: "outline",
    closed: "default",
  }

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true)
      try {
        const [outreachData, leadsData] = await Promise.all([
          fetchOutreachEvents(),
          fetchLeads(),
        ])
        setOutreach(outreachData)
        setLeads(leadsData)
      } catch (error) {
        console.error("Failed to load data:", error)
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [])

  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<OutreachEvent | null>(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [eventToDelete, setEventToDelete] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [newOutreach, setNewOutreach] = useState({
    leadIds: [] as string[],
    channel: "email" as OutreachChannel,
    notes: "",
    followUpDays: 0,
  })
  const [selectedEvents, setSelectedEvents] = useState<Set<string>>(new Set())
  const [isBulkDeleting, setIsBulkDeleting] = useState(false)

  const formatDate = (timestamp: string) => {
    return new Date(timestamp).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const handleAddOutreach = async () => {
    if (newOutreach.leadIds.length === 0) {
      showToast("Please select at least one lead", "error")
      return
    }

    try {
      const contactedAt = new Date().toISOString()
      const nextFollowUp = newOutreach.followUpDays > 0
        ? new Date(Date.now() + newOutreach.followUpDays * 24 * 60 * 60 * 1000).toISOString()
        : undefined

      // Create multiple events for selected leads
      const events: Omit<OutreachEvent, "id">[] = newOutreach.leadIds.map(leadId => ({
        leadId,
        channel: newOutreach.channel,
        contactedAt,
        nextFollowUp,
        notes: newOutreach.notes || undefined,
      }))

      const createdEvents = await Promise.all(
        events.map(event => createOutreachEvent(event))
      )

      setOutreach((prev) => [...createdEvents, ...prev])
      setIsDialogOpen(false)
      setNewOutreach({ leadIds: [], channel: "email", notes: "", followUpDays: 0 })
      showToast(`Created ${createdEvents.length} outreach event${createdEvents.length > 1 ? 's' : ''}`, "success")
    } catch (error) {
      console.error("Failed to create outreach event:", error)
      showToast("Failed to create outreach event. Please try again.", "error")
    }
  }

  const handleEditOutreach = async () => {
    if (!editingEvent) return
    
    try {
      const contactedAt = editingEvent.contactedAt
      const followUpDays = (editingEvent as any).followUpDays || 0
      const nextFollowUp = followUpDays > 0
        ? new Date(new Date(contactedAt).getTime() + followUpDays * 24 * 60 * 60 * 1000).toISOString()
        : undefined

      const updates: Partial<OutreachEvent> = {
        channel: editingEvent.channel,
        notes: editingEvent.notes || undefined,
        nextFollowUp,
        outcome: editingEvent.outcome || undefined,
      }
      const updatedEvent = await updateOutreachEvent(editingEvent.id, updates)
      setOutreach((prev) => prev.map((e) => (e.id === editingEvent.id ? updatedEvent : e)))
      setEditingEvent(null)
      showToast("Outreach event updated", "success")
    } catch (error) {
      console.error("Failed to update outreach event:", error)
      const errorMessage = error instanceof Error ? error.message : "Failed to update outreach event. Please try again."
      showToast(errorMessage, "error")
    }
  }

  const confirmDeleteOutreach = (eventId: string) => {
    setEventToDelete(eventId)
    setDeleteConfirmOpen(true)
  }

  const handleDeleteOutreach = async () => {
    if (!eventToDelete) return

    setIsDeleting(true)
    try {
      await deleteOutreachEvent(eventToDelete)
      setOutreach((prev) => prev.filter((e) => e.id !== eventToDelete))
      showToast("Outreach event deleted", "success")
    } catch (error) {
      console.error("Failed to delete outreach event:", error)
      const errorMessage = error instanceof Error ? error.message : "Failed to delete outreach event. Please try again."
      showToast(errorMessage, "error")
    } finally {
      setIsDeleting(false)
      setDeleteConfirmOpen(false)
      setEventToDelete(null)
    }
  }

  const handleBulkDelete = async () => {
    if (selectedEvents.size === 0) {
      showToast("Please select at least one event to delete", "error")
      return
    }

    setIsBulkDeleting(true)
    try {
      await bulkDeleteOutreachEvents(Array.from(selectedEvents))
      setOutreach((prev) => prev.filter((e) => !selectedEvents.has(e.id)))
      showToast(`Deleted ${selectedEvents.size} outreach event${selectedEvents.size > 1 ? 's' : ''}`, "success")
      setSelectedEvents(new Set())
    } catch (error) {
      console.error("Failed to delete outreach events:", error)
      const errorMessage = error instanceof Error ? error.message : "Failed to delete outreach events. Please try again."
      showToast(errorMessage, "error")
    } finally {
      setIsBulkDeleting(false)
    }
  }

  const toggleEventSelection = (eventId: string) => {
    setSelectedEvents((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(eventId)) {
        newSet.delete(eventId)
      } else {
        newSet.add(eventId)
      }
      return newSet
    })
  }

  const toggleSelectAll = () => {
    if (selectedEvents.size === outreach.length) {
      setSelectedEvents(new Set())
    } else {
      setSelectedEvents(new Set(outreach.map(e => e.id)))
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold">Outreach Tracker</h1>
          <p className="text-muted-foreground">Track your outreach efforts and follow-ups</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Outreach
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Outreach Event</DialogTitle>
              <DialogDescription>
                Record a new outreach contact with a lead
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="lead">Leads (Select multiple)</Label>
                <div className="border rounded-md p-4 max-h-[200px] overflow-y-auto">
                  {leads.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No saved leads available</p>
                  ) : (
                    <div className="space-y-2">
                      {leads.map((lead) => (
                        <div key={lead.id} className="flex items-center space-x-2">
                          <Checkbox
                            id={`lead-${lead.id}`}
                            checked={newOutreach.leadIds.includes(lead.id)}
                            onCheckedChange={(checked) => {
                              setNewOutreach((prev) => {
                                if (checked) {
                                  return { ...prev, leadIds: [...prev.leadIds, lead.id] }
                                } else {
                                  return { ...prev, leadIds: prev.leadIds.filter(id => id !== lead.id) }
                                }
                              })
                            }}
                          />
                          <Label
                            htmlFor={`lead-${lead.id}`}
                            className="text-sm font-normal cursor-pointer flex-1"
                          >
                            {lead.businessName} - {lead.location}
                          </Label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {newOutreach.leadIds.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {newOutreach.leadIds.length} lead{newOutreach.leadIds.length > 1 ? 's' : ''} selected
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="channel">Channel</Label>
                <Select
                  value={newOutreach.channel}
                  onValueChange={(v) =>
                    setNewOutreach((prev) => ({ ...prev, channel: v as OutreachChannel }))
                  }
                >
                  <SelectTrigger id="channel" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="phone">Phone</SelectItem>
                    <SelectItem value="socials">Socials</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="followUpDays">Follow up notification</Label>
                <Select
                  value={newOutreach.followUpDays.toString()}
                  onValueChange={(v) =>
                    setNewOutreach((prev) => ({ ...prev, followUpDays: parseInt(v) || 0 }))
                  }
                >
                  <SelectTrigger id="followUpDays" className="w-full">
                    <SelectValue placeholder="Select days" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 30 }, (_, i) => i + 1).map((days) => (
                      <SelectItem key={days} value={days.toString()}>
                        {days} {days === 1 ? "day" : "days"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  placeholder="Add notes about this outreach"
                  value={newOutreach.notes}
                  onChange={(e) =>
                    setNewOutreach((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  className="min-h-[100px]"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAddOutreach}>Add Outreach</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {outreach.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <MessageSquare className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">No outreach tracked</h3>
            <p className="text-center text-muted-foreground">
              Start tracking your outreach efforts by adding a new outreach event
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="flex flex-col overflow-hidden">
          <CardHeader className="flex-shrink-0">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Outreach Events ({outreach.length})</CardTitle>
                <CardDescription>Your outreach history</CardDescription>
              </div>
              {selectedEvents.size > 0 && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleBulkDelete}
                  disabled={isBulkDeleting}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Selected ({selectedEvents.size})
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden">
            <div className="h-full overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">
                      <Checkbox
                        checked={selectedEvents.size === outreach.length && outreach.length > 0}
                        onCheckedChange={toggleSelectAll}
                      />
                    </TableHead>
                    <TableHead>Lead ID</TableHead>
                    <TableHead>Channel</TableHead>
                    <TableHead>Contacted</TableHead>
                    <TableHead>Next Follow-up</TableHead>
                    <TableHead>Outcome</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {outreach.map((event) => {
                    const ChannelIcon = channelIcons[event.channel]
                    return (
                      <TableRow key={event.id}>
                        <TableCell>
                          <Checkbox
                            checked={selectedEvents.has(event.id)}
                            onCheckedChange={() => toggleEventSelection(event.id)}
                          />
                        </TableCell>
                        <TableCell className="font-medium">
                          {leads.find((l) => l.id === event.leadId)?.businessName || event.leadId}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <ChannelIcon className="h-4 w-4" />
                            <span className="capitalize">{event.channel}</span>
                          </div>
                        </TableCell>
                        <TableCell>{formatDate(event.contactedAt)}</TableCell>
                        <TableCell>
                          {event.nextFollowUp ? (
                            <div className="flex items-center gap-2">
                              <Calendar className="h-4 w-4 text-muted-foreground" />
                              <span>{formatDate(event.nextFollowUp)}</span>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {event.outcome && (
                            <Badge variant={outcomeColors[event.outcome] as any}>
                              {event.outcome.replace("-", " ")}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="max-w-[300px]">
                          <p className="truncate text-sm">{event.notes || "—"}</p>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                // Calculate follow-up days from nextFollowUp if it exists
                                const followUpDays = event.nextFollowUp
                                  ? Math.ceil(
                                      (new Date(event.nextFollowUp).getTime() -
                                        new Date(event.contactedAt).getTime()) /
                                        (24 * 60 * 60 * 1000)
                                    )
                                  : 0
                                setEditingEvent({
                                  ...event,
                                  followUpDays,
                                } as OutreachEvent & { followUpDays: number })
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                              <span className="sr-only">Edit</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => confirmDeleteOutreach(event.id)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                              <span className="sr-only">Delete</span>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Edit Dialog */}
      <Dialog open={!!editingEvent} onOpenChange={(open) => !open && setEditingEvent(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Outreach Event</DialogTitle>
            <DialogDescription>
              Update outreach event details
            </DialogDescription>
          </DialogHeader>
          {editingEvent && (
            <>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-lead">Lead</Label>
                  <Select
                    value={editingEvent.leadId}
                    disabled
                  >
                    <SelectTrigger id="edit-lead" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {leads.map((lead) => (
                        <SelectItem key={lead.id} value={lead.id}>
                          {lead.businessName} - {lead.location}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-channel">Channel</Label>
                  <Select
                    value={editingEvent.channel}
                    onValueChange={(v) =>
                      setEditingEvent((prev) =>
                        prev ? { ...prev, channel: v as OutreachChannel } : null
                      )
                    }
                  >
                    <SelectTrigger id="edit-channel" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="phone">Phone</SelectItem>
                      <SelectItem value="socials">Socials</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-followUpDays">Follow up notification</Label>
                  <Select
                    value={(editingEvent as any).followUpDays?.toString() || "0"}
                    onValueChange={(v) =>
                      setEditingEvent((prev) =>
                        prev
                          ? ({ ...prev, followUpDays: parseInt(v) || 0 } as OutreachEvent & {
                              followUpDays: number
                            })
                          : null
                      )
                    }
                  >
                    <SelectTrigger id="edit-followUpDays" className="w-full">
                      <SelectValue placeholder="Select days" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">No follow-up</SelectItem>
                      {Array.from({ length: 30 }, (_, i) => i + 1).map((days) => (
                        <SelectItem key={days} value={days.toString()}>
                          {days} {days === 1 ? "day" : "days"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-outcome">Outcome</Label>
                  <Select
                    value={editingEvent.outcome || "none"}
                    onValueChange={(v) =>
                      setEditingEvent((prev) =>
                        prev
                          ? {
                              ...prev,
                              outcome: v === "none" ? undefined : (v as OutreachEvent["outcome"]),
                            }
                          : null
                      )
                    }
                  >
                    <SelectTrigger id="edit-outcome" className="w-full">
                      <SelectValue placeholder="Select outcome" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No outcome</SelectItem>
                      <SelectItem value="no-response">No Response</SelectItem>
                      <SelectItem value="interested">Interested</SelectItem>
                      <SelectItem value="not-interested">Not Interested</SelectItem>
                      <SelectItem value="scheduled">Scheduled</SelectItem>
                      <SelectItem value="closed">Closed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-notes">Notes</Label>
                  <Textarea
                    id="edit-notes"
                    placeholder="Add notes about this outreach"
                    value={editingEvent.notes || ""}
                    onChange={(e) =>
                      setEditingEvent((prev) =>
                        prev ? { ...prev, notes: e.target.value } : null
                      )
                    }
                    className="min-h-[100px]"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditingEvent(null)}>
                  Cancel
                </Button>
                <Button onClick={handleEditOutreach}>Save Changes</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete Outreach Event"
        description="Are you sure you want to delete this outreach event? This action cannot be undone."
        confirmText="Delete"
        onConfirm={handleDeleteOutreach}
        isLoading={isDeleting}
      />
    </div>
  )
}

