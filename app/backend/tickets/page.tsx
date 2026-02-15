"use client"

import { useState, useEffect, useRef } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { checkIsAdmin } from "@/lib/api/admin"
import { getTickets, updateTicketStatus, type Ticket } from "@/lib/api/tickets"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import UnauthorizedPage from "@/components/app/UnauthorizedPage"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Ticket as TicketIcon, Search, Plus, MoreHorizontal, HelpCircle, Bug, MessageSquare } from "lucide-react"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { TICKET_TYPE_LABELS, TICKET_STATUS_LABELS } from "@/lib/seekter/ticket-types"
import { Pagination } from "@/components/app/Pagination"
import { showToast } from "@/lib/utils/toast"
import { TicketDetailDrawer } from "@/components/app/admin/TicketDetailDrawer"

export default function AdminTicketsPage() {
  const { user, loading: authLoading } = useAuth()
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [isChecking, setIsChecking] = useState(true)
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedTypes, setSelectedTypes] = useState<Set<string>>(new Set(["general", "help", "bug"]))
  const [selectedStatuses, setSelectedStatuses] = useState<Set<string>>(new Set(["open", "in_progress", "resolved", "closed"]))
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null)
  const [ticketDrawerOpen, setTicketDrawerOpen] = useState(false)
  const hasCheckedAdmin = useRef(false)
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(10)

  useEffect(() => {
    // Only check admin status once when user is available and not loading
    if (authLoading || hasCheckedAdmin.current) return
    
    const checkAdmin = async () => {
      if (!user) {
        setIsAdmin(false)
        setIsChecking(false)
        return
      }

      hasCheckedAdmin.current = true
      try {
        const adminStatus = await checkIsAdmin()
        setIsAdmin(adminStatus)
        if (adminStatus) {
          fetchTickets()
        }
      } catch (error) {
        console.error("Error checking admin status:", error)
        setIsAdmin(false)
      } finally {
        setIsChecking(false)
      }
    }

    checkAdmin()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]) // Only re-check if user or authLoading changes

  const fetchTickets = async () => {
    try {
      setIsLoading(true)
      const data = await getTickets()
      setTickets(data.tickets || [])
    } catch (error: any) {
      showToast(error.message || "Failed to fetch tickets", "error")
    } finally {
      setIsLoading(false)
    }
  }

  const handleTicketClick = (ticket: Ticket) => {
    setSelectedTicket(ticket)
    setTicketDrawerOpen(true)
  }

  const handleStatusChange = async (ticketId: string, status: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation()
    }
    
    if (!ticketId) {
      showToast("Invalid ticket ID", "error")
      return
    }
    
    try {
      await updateTicketStatus(ticketId, status)
      showToast("Ticket status updated", "success")
      fetchTickets()
      // Update selected ticket if it's the same one
      if (selectedTicket && selectedTicket.id === ticketId) {
        setSelectedTicket({ ...selectedTicket, status: status as any })
      }
    } catch (error: any) {
      showToast(error.message || "Failed to update ticket", "error")
    }
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "help":
        return HelpCircle
      case "bug":
        return Bug
      default:
        return MessageSquare
    }
  }

  const matchesSearch = (ticket: Ticket, query: string): boolean => {
    if (!query) return true
    const lowerQuery = query.toLowerCase()
    return (
      ticket.subject.toLowerCase().includes(lowerQuery) ||
      ticket.description.toLowerCase().includes(lowerQuery) ||
      (ticket.userEmail || "").toLowerCase().includes(lowerQuery) ||
      (ticket.userName || "").toLowerCase().includes(lowerQuery)
    )
  }

  const filteredTickets = (tickets || []).filter((ticket) => {
    if (searchQuery.trim() && !matchesSearch(ticket, searchQuery.trim())) {
      return false
    }
    
    if (!selectedTypes.has(ticket.type)) {
      return false
    }
    
    if (!selectedStatuses.has(ticket.status)) {
      return false
    }
    
    return true
  })

  // Pagination calculations
  const totalTickets = filteredTickets.length
  const totalPages = Math.ceil(totalTickets / rowsPerPage)
  const startIndex = (currentPage - 1) * rowsPerPage
  const endIndex = startIndex + rowsPerPage
  const paginatedTickets = filteredTickets.slice(startIndex, endIndex)
  
  // Reset to page 1 when filters change or rows per page changes
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, selectedTypes, selectedStatuses, rowsPerPage])

  // Adjust current page if it's out of bounds
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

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
    <div className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-bold tracking-tight">Tickets</h2>
        <p className="text-muted-foreground">
          Manage user support tickets and bug reports
        </p>
      </div>

      <Card>
        <CardContent className="py-6">
          <div className="flex items-center gap-2">
            <div className="relative w-[300px]">
              <Input
                placeholder="Search tickets..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full"
              />
            </div>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 border-dashed">
                  <div className="flex items-center justify-center h-4 w-4 rounded-full border border-current">
                    <Plus className="h-3 w-3" />
                  </div>
                  Type
                  {selectedTypes.size < 3 && (
                    <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                      {selectedTypes.size}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56" align="start">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 px-2 py-1.5">
                    <Search className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Type</span>
                  </div>
                  <div className="space-y-1">
                    {(["general", "help", "bug"] as const).map((type) => {
                      const isChecked = selectedTypes.has(type)
                      const Icon = getTypeIcon(type)
                      return (
                        <div
                          key={type}
                          className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-accent cursor-pointer"
                          onClick={() => {
                            const newSet = new Set(selectedTypes)
                            if (isChecked) {
                              newSet.delete(type)
                            } else {
                              newSet.add(type)
                            }
                            setSelectedTypes(newSet)
                          }}
                        >
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={(checked) => {
                              const newSet = new Set(selectedTypes)
                              if (checked) {
                                newSet.add(type)
                              } else {
                                newSet.delete(type)
                              }
                              setSelectedTypes(newSet)
                            }}
                          />
                          <Icon className="h-4 w-4" />
                          <span className="text-sm flex-1">{TICKET_TYPE_LABELS[type]}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 border-dashed">
                  <div className="flex items-center justify-center h-4 w-4 rounded-full border border-current">
                    <Plus className="h-3 w-3" />
                  </div>
                  Status
                  {selectedStatuses.size < 4 && (
                    <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                      {selectedStatuses.size}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56" align="start">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 px-2 py-1.5">
                    <Search className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Status</span>
                  </div>
                  <div className="space-y-1">
                    {(["open", "in_progress", "resolved", "closed"] as const).map((status) => {
                      const isChecked = selectedStatuses.has(status)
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
                          <span className="text-sm flex-1">{TICKET_STATUS_LABELS[status]}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tickets</CardTitle>
          <CardDescription>View and manage user support tickets</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <TicketIcon className="h-12 w-12 text-muted-foreground/50" />
              <h3 className="mt-4 text-lg font-semibold">No Tickets Found</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {tickets.length === 0
                  ? "No tickets have been submitted yet"
                  : "No tickets match your filters"}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedTickets.map((ticket) => {
                  const TypeIcon = getTypeIcon(ticket.type)
                  return (
                    <TableRow 
                      key={ticket.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleTicketClick(ticket)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <TypeIcon className="h-4 w-4" />
                          <span>{TICKET_TYPE_LABELS[ticket.type]}</span>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-md">
                        <div className="truncate">{ticket.subject}</div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{ticket.userName || ticket.userEmail?.split("@")[0] || "Unknown"}</div>
                          <div className="text-sm text-muted-foreground">{ticket.userEmail || "-"}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {TICKET_STATUS_LABELS[ticket.status]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {(() => {
                          try {
                            const date = new Date(ticket.createdAt)
                            if (isNaN(date.getTime())) {
                              return <span className="text-muted-foreground">Invalid Date</span>
                            }
                            return date.toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })
                          } catch {
                            return <span className="text-muted-foreground">Invalid Date</span>
                          }
                        })()}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="sm" onClick={(e) => e.stopPropagation()}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                            {ticket.status !== "in_progress" && (
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation()
                                  console.log("Updating ticket:", ticket.id, "to in_progress")
                                  if (ticket.id) {
                                    handleStatusChange(ticket.id, "in_progress", e)
                                  } else {
                                    console.error("Ticket ID is missing:", ticket)
                                    showToast("Ticket ID is missing", "error")
                                  }
                                }}
                              >
                                Mark as In Progress
                              </DropdownMenuItem>
                            )}
                            {ticket.status !== "resolved" && (
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation()
                                  console.log("Updating ticket:", ticket.id, "to resolved")
                                  if (ticket.id) {
                                    handleStatusChange(ticket.id, "resolved", e)
                                  } else {
                                    console.error("Ticket ID is missing:", ticket)
                                    showToast("Ticket ID is missing", "error")
                                  }
                                }}
                              >
                                Mark as Resolved
                              </DropdownMenuItem>
                            )}
                            {ticket.status !== "closed" && (
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation()
                                  console.log("Updating ticket:", ticket.id, "to closed")
                                  if (ticket.id) {
                                    handleStatusChange(ticket.id, "closed", e)
                                  } else {
                                    console.error("Ticket ID is missing:", ticket)
                                    showToast("Ticket ID is missing", "error")
                                  }
                                }}
                              >
                                Close Ticket
                              </DropdownMenuItem>
                            )}
                            {ticket.status !== "open" && (
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation()
                                  console.log("Updating ticket:", ticket.id, "to open")
                                  if (ticket.id) {
                                    handleStatusChange(ticket.id, "open", e)
                                  } else {
                                    console.error("Ticket ID is missing:", ticket)
                                    showToast("Ticket ID is missing", "error")
                                  }
                                }}
                              >
                                Reopen Ticket
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
          {totalTickets > 10 && (
            <div className="border-t px-6 py-4">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalTickets}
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

      <TicketDetailDrawer
        ticket={selectedTicket}
        open={ticketDrawerOpen}
        onOpenChange={setTicketDrawerOpen}
      />
    </div>
  )
}
