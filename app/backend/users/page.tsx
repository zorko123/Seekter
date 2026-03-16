"use client"

import { useState, useEffect, useRef } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { checkIsAdmin } from "@/lib/api/admin"
import { getAllUsers, inviteUser, addUser, updateUserStatus, deleteUser, bulkDeleteUsers, suspendUser, resumeUser, activateUser, bulkAction, type User } from "@/lib/api/users"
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
import { Users as UsersIcon, MailPlus, UserPlus, Search, Plus, MoreHorizontal, Trash2, CheckSquare, Square, Play, Pause, RotateCcw } from "lucide-react"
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
import { UsersInviteDialog } from "@/components/app/admin/UsersInviteDialog"
import { UsersAddDialog } from "@/components/app/admin/UsersAddDialog"
import { Pagination } from "@/components/app/Pagination"
import { showToast } from "@/lib/utils/toast"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu as DropdownMenuBulk,
  DropdownMenuContent as DropdownMenuContentBulk,
  DropdownMenuItem as DropdownMenuItemBulk,
  DropdownMenuTrigger as DropdownMenuTriggerBulk,
} from "@/components/ui/dropdown-menu"

export default function AdminUsersPage() {
  const { user, loading: authLoading } = useAuth()
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [isChecking, setIsChecking] = useState(true)
  const [users, setUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedRoles, setSelectedRoles] = useState<Set<string>>(new Set(["admin", "user"]))
  const [selectedStatuses, setSelectedStatuses] = useState<Set<string>>(new Set(["active", "on_hold", "cancelled", "expired", "pending", "inactive", "invited", "suspended", "scheduled_for_cancellation"]))
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false)
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [selectedUsers, setSelectedUsers] = useState<Set<string>>(new Set())
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [activateDialogOpen, setActivateDialogOpen] = useState(false)
  const [activateUserId, setActivateUserId] = useState<string | null>(null)
  const [selectedPlanId, setSelectedPlanId] = useState<string>("starter")
  const [selectedBillingInterval, setSelectedBillingInterval] = useState<string>("monthly")
  const [isActivating, setIsActivating] = useState(false)
  const [isSuspending, setIsSuspending] = useState(false)
  const [isResuming, setIsResuming] = useState(false)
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
          fetchUsers()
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

  const fetchUsers = async () => {
    try {
      setIsLoading(true)
      const data = await getAllUsers()
      setUsers(data.users || [])
    } catch (error: any) {
      showToast(error.message || "Failed to fetch users", "error")
    } finally {
      setIsLoading(false)
    }
  }

  const handleInvite = async (email: string, role: string, description?: string) => {
    try {
      await inviteUser(email, role, description)
      showToast("User invitation sent", "success")
      setInviteDialogOpen(false)
      fetchUsers()
    } catch (error: any) {
      showToast(error.message || "Failed to invite user", "error")
    }
  }

  const handleAdd = async (data: { email: string; name: string; role: string; password: string }) => {
    try {
      await addUser(data)
      showToast("User created successfully", "success")
      setAddDialogOpen(false)
      fetchUsers()
    } catch (error: any) {
      showToast(error.message || "Failed to add user", "error")
    }
  }

  const handleSuspend = async (userId: string) => {
    setIsSuspending(true)
    try {
      await suspendUser(userId)
      showToast("User suspended successfully", "success")
      fetchUsers()
    } catch (error: any) {
      showToast(error.message || "Failed to suspend user", "error")
    } finally {
      setIsSuspending(false)
    }
  }

  const handleResume = async (userId: string) => {
    setIsResuming(true)
    try {
      await resumeUser(userId)
      showToast("User resumed; subscription is active again.", "success")
      fetchUsers()
    } catch (error: any) {
      showToast(error.message || "Failed to resume user", "error")
    } finally {
      setIsResuming(false)
    }
  }

  const handleActivate = async (userId: string, planId: string, billingInterval: string) => {
    setIsActivating(true)
    try {
      await activateUser(userId, planId, billingInterval)
      showToast(`Subscription activated: ${planId} (${billingInterval})`, "success")
      setActivateDialogOpen(false)
      setActivateUserId(null)
      fetchUsers()
    } catch (error: any) {
      showToast(error.message || "Failed to activate subscription", "error")
    } finally {
      setIsActivating(false)
    }
  }

  const handleBulkSuspend = async () => {
    const userIds = Array.from(selectedUsers)
    if (userIds.length === 0) return

    setIsSuspending(true)
    try {
      const result = await bulkAction(userIds, "suspend")
      showToast(`Suspended ${result.results.success} user(s)${result.results.failed > 0 ? `, ${result.results.failed} failed` : ""}`, "success")
      setSelectedUsers(new Set())
      fetchUsers()
    } catch (error: any) {
      showToast(error.message || "Failed to suspend users", "error")
    } finally {
      setIsSuspending(false)
    }
  }

  const handleBulkActivate = async (planId: string, billingInterval: string) => {
    const userIds = Array.from(selectedUsers)
    if (userIds.length === 0) return

    setIsActivating(true)
    try {
      const result = await bulkAction(userIds, "activate", planId, billingInterval)
      showToast(`Activated ${result.results.success} user(s)${result.results.failed > 0 ? `, ${result.results.failed} failed` : ""}`, "success")
      setSelectedUsers(new Set())
      setActivateDialogOpen(false)
      fetchUsers()
    } catch (error: any) {
      showToast(error.message || "Failed to activate users", "error")
    } finally {
      setIsActivating(false)
    }
  }

  const handleBulkDelete = async () => {
    const userIds = Array.from(selectedUsers)
    if (userIds.length === 0) return

    setIsDeleting(true)
    try {
      const result = await bulkDeleteUsers(userIds)
      showToast(`Deleted ${result.successful} user(s)${result.failed > 0 ? `, ${result.failed} failed` : ""}`, "success")
      setSelectedUsers(new Set())
      fetchUsers()
    } catch (error: any) {
      showToast(error.message || "Failed to delete users", "error")
    } finally {
      setIsDeleting(false)
      setBulkDeleteConfirmOpen(false)
    }
  }

  const toggleUserSelection = (userId: string) => {
    const newSet = new Set(selectedUsers)
    if (newSet.has(userId)) {
      newSet.delete(userId)
    } else {
      newSet.add(userId)
    }
    setSelectedUsers(newSet)
  }

  const toggleAllUsers = () => {
    if (selectedUsers.size === paginatedUsers.length) {
      setSelectedUsers(new Set())
    } else {
      setSelectedUsers(new Set(paginatedUsers.map((u) => u.id)))
    }
  }

  const matchesSearch = (user: User, query: string): boolean => {
    if (!query) return true
    const lowerQuery = query.toLowerCase()
    return (
      (user.name || "").toLowerCase().includes(lowerQuery) ||
      user.email.toLowerCase().includes(lowerQuery) ||
      (user.subscription || "").toLowerCase().includes(lowerQuery) ||
      (user.package || "").toLowerCase().includes(lowerQuery)
    )
  }

  const filteredUsers = (users || []).filter((user) => {
    if (searchQuery.trim() && !matchesSearch(user, searchQuery.trim())) {
      return false
    }
    
    const userRole = user.isAdmin ? "admin" : "user"
    if (!selectedRoles.has(userRole)) {
      return false
    }
    
    // Check subscription status (active, on_hold, cancelled, expired, pending)
    // or account status (inactive, invited, suspended)
    const userStatus = user.status || "active"
    if (!selectedStatuses.has(userStatus)) {
      return false
    }
    
    return true
  })

  // Pagination calculations
  const totalUsers = filteredUsers.length
  const totalPages = Math.ceil(totalUsers / rowsPerPage)
  const startIndex = (currentPage - 1) * rowsPerPage
  const endIndex = startIndex + rowsPerPage
  const paginatedUsers = filteredUsers.slice(startIndex, endIndex)
  
  // Reset to page 1 when filters change or rows per page changes
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, selectedRoles, selectedStatuses, rowsPerPage])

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
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">User List</h2>
          <p className="text-muted-foreground">
            Manage your users and their roles here.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="space-x-1"
            onClick={() => setInviteDialogOpen(true)}
          >
            <span>Invite User</span> <MailPlus size={18} />
          </Button>
          <Button className="space-x-1" onClick={() => setAddDialogOpen(true)}>
            <span>Add User</span> <UserPlus size={18} />
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="py-6">
          <div className="flex items-center gap-2">
            <div className="relative w-[300px]">
              <Input
                placeholder="Search users..."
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
                  Role
                  {selectedRoles.size < 2 && (
                    <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                      {selectedRoles.size}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56" align="start">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 px-2 py-1.5">
                    <Search className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Role</span>
                  </div>
                  <div className="space-y-1">
                    {["admin", "user"].map((role) => {
                      const isChecked = selectedRoles.has(role)
                      return (
                        <div
                          key={role}
                          className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-accent cursor-pointer"
                          onClick={() => {
                            const newSet = new Set(selectedRoles)
                            if (isChecked) {
                              newSet.delete(role)
                            } else {
                              newSet.add(role)
                            }
                            setSelectedRoles(newSet)
                          }}
                        >
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={(checked) => {
                              const newSet = new Set(selectedRoles)
                              if (checked) {
                                newSet.add(role)
                              } else {
                                newSet.delete(role)
                              }
                              setSelectedRoles(newSet)
                            }}
                          />
                          <span className="text-sm flex-1 capitalize">{role}</span>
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
                  {selectedStatuses.size < 8 && (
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
                    {["active", "on_hold", "cancelled", "expired", "pending", "inactive", "invited", "suspended"].map((status) => {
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
                          <span className="text-sm flex-1 capitalize">{status}</span>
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
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Users ({totalUsers})</CardTitle>
              <CardDescription>Manage users and their roles</CardDescription>
            </div>
            {selectedUsers.size > 0 && (
              <DropdownMenuBulk>
                <DropdownMenuTriggerBulk asChild>
                  <Button variant="outline" disabled={isDeleting || isSuspending || isActivating}>
                    Bulk Actions ({selectedUsers.size})
                  </Button>
                </DropdownMenuTriggerBulk>
                <DropdownMenuContentBulk align="end">
                  <DropdownMenuItemBulk
                    onClick={() => {
                      setActivateUserId(null)
                      setSelectedPlanId("starter")
                      setSelectedBillingInterval("monthly")
                      setActivateDialogOpen(true)
                    }}
                    disabled={isActivating}
                  >
                    <Play className="h-4 w-4 mr-2" />
                    Activate
                  </DropdownMenuItemBulk>
                  <DropdownMenuItemBulk
                    onClick={handleBulkSuspend}
                    disabled={isSuspending}
                  >
                    <Pause className="h-4 w-4 mr-2" />
                    Suspend
                  </DropdownMenuItemBulk>
                  <DropdownMenuItemBulk
                    className="text-destructive"
                    onClick={() => setBulkDeleteConfirmOpen(true)}
                    disabled={isDeleting}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </DropdownMenuItemBulk>
                </DropdownMenuContentBulk>
              </DropdownMenuBulk>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <UsersIcon className="h-12 w-12 text-muted-foreground/50" />
              <h3 className="mt-4 text-lg font-semibold">No Users Found</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {users.length === 0
                  ? "No users in the system yet"
                  : "No users match your filters"}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={selectedUsers.size === paginatedUsers.length && paginatedUsers.length > 0}
                      onCheckedChange={toggleAllUsers}
                    />
                  </TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Subscription</TableHead>
                  <TableHead>Package</TableHead>
                  <TableHead>Next billing</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Last sign in</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedUsers.map((userItem) => {
                  const isSelected = selectedUsers.has(userItem.id)
                  // Get subscription status badge with colors (like image 5)
                  const getStatusBadge = (status?: string) => {
                    const statusValue = status || "pending"
                    let className = "capitalize border"
                    let bgColor = ""
                    let textColor = ""
                    let borderColor = ""

                    switch (statusValue) {
                      case "active":
                        bgColor = "bg-green-500/10"
                        textColor = "text-green-500"
                        borderColor = "border-green-500/20"
                        break
                      case "on_hold":
                        bgColor = "bg-orange-500/10"
                        textColor = "text-orange-500"
                        borderColor = "border-orange-500/20"
                        break
                      case "cancelled":
                        bgColor = "bg-red-500/10"
                        textColor = "text-red-500"
                        borderColor = "border-red-500/20"
                        break
                      case "expired":
                        bgColor = "bg-gray-500/10"
                        textColor = "text-gray-500"
                        borderColor = "border-gray-500/20"
                        break
                      case "pending":
                        bgColor = "bg-yellow-500/10"
                        textColor = "text-yellow-500"
                        borderColor = "border-yellow-500/20"
                        break
                      case "scheduled_for_cancellation":
                        bgColor = "bg-amber-500/10"
                        textColor = "text-amber-500"
                        borderColor = "border-amber-500/20"
                        break
                      default:
                        bgColor = "bg-gray-500/10"
                        textColor = "text-gray-500"
                        borderColor = "border-gray-500/20"
                    }

                    const label = statusValue === "scheduled_for_cancellation" ? "Scheduled for cancellation" : statusValue
                    const dateStr = statusValue === "scheduled_for_cancellation" && userItem.cancellationScheduledAt
                      ? new Date(userItem.cancellationScheduledAt).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
                      : null
                    return (
                      <span className="flex flex-col gap-0.5">
                        <Badge className={`${className} ${bgColor} ${textColor} ${borderColor}`}>
                          {label}
                        </Badge>
                        {dateStr && <span className="text-xs text-muted-foreground">{dateStr}</span>}
                      </span>
                    )
                  }

                  // Package badge colors (match settings: Starter=blue, Growth=green, Business=purple)
                  const getPackageBadge = (pkg?: string) => {
                    const value = (pkg || "Pending").toLowerCase()
                    let bgColor = "bg-gray-500/10"
                    let textColor = "text-gray-500"
                    let borderColor = "border-gray-500/20"
                    switch (value) {
                      case "trial":
                        bgColor = "bg-amber-500/10"
                        textColor = "text-amber-500"
                        borderColor = "border-amber-500/20"
                        break
                      case "early adopter":
                        bgColor = "bg-teal-500/10"
                        textColor = "text-teal-500"
                        borderColor = "border-teal-500/20"
                        break
                      case "starter":
                        bgColor = "bg-blue-500/10"
                        textColor = "text-blue-500"
                        borderColor = "border-blue-500/20"
                        break
                      case "growth":
                        bgColor = "bg-green-500/10"
                        textColor = "text-green-500"
                        borderColor = "border-green-500/20"
                        break
                      case "business":
                        bgColor = "bg-purple-500/10"
                        textColor = "text-purple-500"
                        borderColor = "border-purple-500/20"
                        break
                      default:
                        break
                    }
                    const display = userItem.package || "Pending"
                    return (
                      <Badge className={`capitalize border ${bgColor} ${textColor} ${borderColor}`}>
                        {display}
                      </Badge>
                    )
                  }

                  return (
                    <TableRow key={userItem.id}>
                      <TableCell>
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleUserSelection(userItem.id)}
                        />
                      </TableCell>
                      <TableCell>{userItem.name || "-"}</TableCell>
                      <TableCell>{userItem.email}</TableCell>
                      <TableCell>
                        <Badge variant={userItem.isAdmin ? "default" : "secondary"}>
                          {userItem.isAdmin ? "Admin" : "User"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(userItem.status)}
                      </TableCell>
                      <TableCell className="capitalize">{userItem.subscription || "trial"}</TableCell>
                      <TableCell>{getPackageBadge(userItem.package)}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {userItem.nextBillingDate
                          ? new Date(userItem.nextBillingDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                          : "—"}
                      </TableCell>
                      <TableCell>{new Date(userItem.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell className="text-muted-foreground whitespace-nowrap">
                        {userItem.lastSignInAt
                          ? (() => {
                              const d = new Date(userItem.lastSignInAt)
                              const day = d.getDate()
                              const month = d.toLocaleString("en-GB", { month: "short" })
                              const year = d.getFullYear()
                              const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false })
                              return `${day} ${month}, ${year} ${time}`
                            })()
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => {
                                setActivateUserId(userItem.id)
                                setSelectedPlanId(userItem.subscriptionType || "starter")
                                setSelectedBillingInterval(userItem.billingInterval || "monthly")
                                setActivateDialogOpen(true)
                              }}
                              disabled={isActivating}
                            >
                              <Play className="h-4 w-4 mr-2" />
                              Activate
                            </DropdownMenuItem>
                            {userItem.status === "on_hold" ? (
                              <DropdownMenuItem
                                onClick={() => handleResume(userItem.id)}
                                disabled={isResuming}
                              >
                                <RotateCcw className="h-4 w-4 mr-2" />
                                Resume
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                onClick={() => handleSuspend(userItem.id)}
                                disabled={isSuspending}
                              >
                                <Pause className="h-4 w-4 mr-2" />
                                Suspend
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => {
                                setSelectedUsers(new Set([userItem.id]))
                                setBulkDeleteConfirmOpen(true)
                              }}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
          {totalUsers > 10 && (
            <div className="border-t px-6 py-4">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalUsers}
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

      <UsersInviteDialog
        open={inviteDialogOpen}
        onOpenChange={setInviteDialogOpen}
        onInvite={handleInvite}
      />

      <UsersAddDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        onAdd={handleAdd}
      />

      <ConfirmDialog
        open={bulkDeleteConfirmOpen}
        onOpenChange={setBulkDeleteConfirmOpen}
        title="Delete Users"
        description={`Are you sure you want to delete ${selectedUsers.size} user(s)? This action cannot be undone and will permanently delete the user(s) from the database.`}
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={handleBulkDelete}
        variant="destructive"
        isLoading={isDeleting}
      />

      <Dialog open={activateDialogOpen} onOpenChange={setActivateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {activateUserId ? "Activate User Subscription" : `Activate ${selectedUsers.size} User(s)`}
            </DialogTitle>
            <DialogDescription>
              Select a plan and billing interval to activate the subscription without payment.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Plan</label>
              <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="early_adopter">Early Adopter</SelectItem>
                  <SelectItem value="starter">Starter</SelectItem>
                  <SelectItem value="growth">Growth</SelectItem>
                  <SelectItem value="business">Business</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Billing Interval</label>
              <Select value={selectedBillingInterval} onValueChange={setSelectedBillingInterval}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setActivateDialogOpen(false)
                setActivateUserId(null)
              }}
              disabled={isActivating}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (activateUserId) {
                  handleActivate(activateUserId, selectedPlanId, selectedBillingInterval)
                } else {
                  handleBulkActivate(selectedPlanId, selectedBillingInterval)
                }
              }}
              disabled={isActivating}
            >
              {isActivating ? "Activating..." : "Activate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
