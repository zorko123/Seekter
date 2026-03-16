"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { checkIsAdmin } from "@/lib/api/admin"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { UserPlus, DollarSign, Users, TrendingUp, Plus, Edit, Copy, ExternalLink, MoreVertical, CheckSquare, Square, Trash2, Pause, Play } from "lucide-react"
import UnauthorizedPage from "@/components/app/UnauthorizedPage"
import { getDisplayAmount } from "@/lib/subscription/plans"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"
import { showToast } from "@/lib/utils/toast"

interface Affiliate {
  id: string
  name: string
  discountCode: string
  commissionRateTier1: number
  commissionRateTier2: number | null
  tier1Threshold: number
  isActive: boolean
  trackingSlug: string
  trackingLink: string | null
  notes: string | null
  totalRevenue: number
  totalCommissions: number
  unpaidCommissions: number
  totalCommissionsPaid: number
  lastPaidAt: string | null
  referralCount: number
  unpaidReferralCount: number
  firstReferralDate: string | null
  lastReferralDate: string | null
  currentTier: number
  currentCommissionRate: number
  payments: any[]
  activePayments: any[]
}

interface AffiliateStats {
  totalAffiliates: number
  totalReferralRevenue: number
  totalCommissionsOwed: number
  totalCommissionsPaid: number
  totalReferrals: number
}

interface Referral {
  id: string
  discount_code: string
  amount_paid: number
  amount_original: number | null
  plan_id: string
  billing_interval: string
  payment_date: string
  userEmail: string
  userName: string
  affiliateName: string
  commission: number
}

export default function AffiliatesPage() {
  const { user, loading: authLoading } = useAuth()
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [isChecking, setIsChecking] = useState(true)
  const [affiliates, setAffiliates] = useState<Affiliate[]>([])
  const [stats, setStats] = useState<AffiliateStats | null>(null)
  const [referrals, setReferrals] = useState<Referral[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState("overview")
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editingAffiliate, setEditingAffiliate] = useState<Affiliate | null>(null)
  const [selectedAffiliate, setSelectedAffiliate] = useState<string | null>(null)
  const [selectedAffiliates, setSelectedAffiliates] = useState<Set<string>>(new Set())
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [affiliateToDelete, setAffiliateToDelete] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    discountCode: "",
    commissionRateTier1: 20,
    commissionRateTier2: null as number | null,
    tier1Threshold: 100,
    notes: "",
  })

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

  useEffect(() => {
    if (!isAdmin || isChecking) return

    const fetchData = async () => {
      setLoading(true)
      try {
        // Fetch affiliates stats
        const affiliatesRes = await fetch("/api/admin/affiliates")
        if (affiliatesRes.ok) {
          const data = await affiliatesRes.json()
          setAffiliates(data.affiliates || [])
          setStats(data.stats || null)
        }

        // Fetch all referrals
        const referralsRes = await fetch("/api/admin/affiliates/referrals")
        if (referralsRes.ok) {
          const data = await referralsRes.json()
          setReferrals(data.referrals || [])
        }
      } catch (error) {
        console.error("Error fetching affiliates data:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [isAdmin, isChecking])

  const handleCreateAffiliate = async () => {
    if (!formData.name.trim() || !formData.discountCode.trim()) {
      showToast("Name and discount code are required", "error")
      return
    }

    try {
      const response = await fetch("/api/admin/affiliates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      const data = await response.json()

      if (response.ok) {
        showToast("Affiliate created successfully", "success")
        setFormData({
          name: "",
          discountCode: "",
          commissionRateTier1: 20,
          commissionRateTier2: null,
          tier1Threshold: 100,
          notes: "",
        })
        setIsCreateDialogOpen(false)
        // Refresh data
        window.location.reload()
      } else {
        showToast(data.error || "Failed to create affiliate", "error")
      }
    } catch (error) {
      console.error("Error creating affiliate:", error)
      showToast("Failed to create affiliate", "error")
    }
  }

  const handleEditAffiliate = (affiliate: Affiliate) => {
    setEditingAffiliate(affiliate)
    setFormData({
      name: affiliate.name,
      discountCode: affiliate.discountCode,
      commissionRateTier1: affiliate.commissionRateTier1,
      commissionRateTier2: affiliate.commissionRateTier2,
      tier1Threshold: affiliate.tier1Threshold,
      notes: affiliate.notes || "",
    })
    setIsEditDialogOpen(true)
  }

  const handleUpdateAffiliate = async () => {
    if (!editingAffiliate) return

    try {
      const response = await fetch("/api/admin/affiliates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingAffiliate.id,
          ...formData,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        showToast("Affiliate updated successfully", "success")
        setIsEditDialogOpen(false)
        setEditingAffiliate(null)
        // Refresh data
        window.location.reload()
      } else {
        showToast(data.error || "Failed to update affiliate", "error")
      }
    } catch (error) {
      console.error("Error updating affiliate:", error)
      showToast("Failed to update affiliate", "error")
    }
  }

  const handleTogglePause = async (affiliate: Affiliate) => {
    try {
      const response = await fetch("/api/admin/affiliates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: affiliate.id,
          isActive: !affiliate.isActive,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        showToast(
          `Affiliate ${!affiliate.isActive ? "activated" : "paused"} successfully`,
          "success"
        )
        // Refresh data
        window.location.reload()
      } else {
        showToast(data.error || "Failed to update affiliate", "error")
      }
    } catch (error) {
      console.error("Error updating affiliate:", error)
      showToast("Failed to update affiliate", "error")
    }
  }

  const handleMarkAsPaid = async (affiliate: Affiliate) => {
    if (affiliate.unpaidCommissions <= 0) {
      showToast("No unpaid commissions to mark as paid", "info")
      return
    }

    try {
      const response = await fetch(`/api/admin/affiliates/${affiliate.id}/mark-paid`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: affiliate.unpaidCommissions, // Mark all unpaid commissions as paid
        }),
      })

      const data = await response.json()

      if (response.ok) {
        showToast(
          `Marked $${affiliate.unpaidCommissions.toFixed(2)} as paid for ${affiliate.name}`,
          "success"
        )
        // Refresh data
        window.location.reload()
      } else {
        showToast(data.error || "Failed to mark commissions as paid", "error")
      }
    } catch (error) {
      console.error("Error marking commissions as paid:", error)
      showToast("Failed to mark commissions as paid", "error")
    }
  }

  const toggleSelectAffiliate = (affiliateId: string) => {
    setSelectedAffiliates((prev) => {
      const next = new Set(prev)
      if (next.has(affiliateId)) {
        next.delete(affiliateId)
      } else {
        next.add(affiliateId)
      }
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selectedAffiliates.size === affiliates.length) {
      setSelectedAffiliates(new Set())
    } else {
      setSelectedAffiliates(new Set(affiliates.map((a) => a.id)))
    }
  }

  const handleDeleteAffiliate = async (affiliateId: string) => {
    setIsDeleting(true)
    try {
      const response = await fetch(`/api/admin/affiliates/${affiliateId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        showToast("Affiliate deleted successfully", "success")
        setDeleteConfirmOpen(false)
        setAffiliateToDelete(null)
        // Refresh data
        window.location.reload()
      } else {
        const data = await response.json()
        showToast(data.error || "Failed to delete affiliate", "error")
      }
    } catch (error) {
      console.error("Error deleting affiliate:", error)
      showToast("Failed to delete affiliate", "error")
    } finally {
      setIsDeleting(false)
    }
  }

  const handleBulkDelete = async () => {
    if (selectedAffiliates.size === 0) return

    setIsDeleting(true)
    try {
      const deletePromises = Array.from(selectedAffiliates).map((id) =>
        fetch(`/api/admin/affiliates/${id}`, { method: "DELETE" })
      )

      const results = await Promise.all(deletePromises)
      const failed = results.filter((r) => !r.ok)

      if (failed.length === 0) {
        showToast(
          `Successfully deleted ${selectedAffiliates.size} affiliate(s)`,
          "success"
        )
        setSelectedAffiliates(new Set())
        // Refresh data
        window.location.reload()
      } else {
        showToast(
          `Failed to delete ${failed.length} affiliate(s)`,
          "error"
        )
      }
    } catch (error) {
      console.error("Error bulk deleting affiliates:", error)
      showToast("Failed to delete affiliates", "error")
    } finally {
      setIsDeleting(false)
    }
  }

  const copyTrackingLink = (link: string) => {
    const fullUrl = `${window.location.origin}${link}`
    navigator.clipboard.writeText(fullUrl)
    showToast("Tracking link copied to clipboard", "success")
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "N/A"
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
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

  const filteredReferrals = selectedAffiliate
    ? referrals.filter(r => r.discount_code?.toUpperCase() === selectedAffiliate.toUpperCase())
    : referrals

  return (
    <div className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Affiliates</h1>
          <p className="text-muted-foreground">Manage affiliate partners and track referrals</p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Create Affiliate
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="affiliates">Affiliates</TabsTrigger>
          <TabsTrigger value="referrals">All Referrals</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <Card key={i}>
                  <CardHeader>
                    <Skeleton className="h-4 w-24" />
                  </CardHeader>
                  <CardContent>
                    <Skeleton className="h-8 w-32" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Affiliates</CardTitle>
                    <UserPlus className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stats?.totalAffiliates || 0}</div>
                    <p className="text-xs text-muted-foreground">Active affiliate partners</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Referral Revenue</CardTitle>
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {stats ? formatCurrency(stats.totalReferralRevenue) : "$0.00"}
                    </div>
                    <p className="text-xs text-muted-foreground">From all referrals</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Commissions Owed</CardTitle>
                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {stats ? formatCurrency(stats.totalCommissionsOwed) : "$0.00"}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Unpaid commissions
                      {stats && stats.totalCommissionsPaid > 0 && (
                        <> • Paid: {formatCurrency(stats.totalCommissionsPaid)}</>
                      )}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Referrals</CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stats?.totalReferrals || 0}</div>
                    <p className="text-xs text-muted-foreground">Successful conversions</p>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="affiliates" className="space-y-4">
          {loading ? (
            <Card>
              <CardContent className="pt-6">
                <Skeleton className="h-64 w-full" />
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Affiliate Partners</CardTitle>
                <CardDescription>Manage affiliates and view their performance</CardDescription>
              </CardHeader>
              <CardContent>
                {affiliates.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No affiliates yet. Create an affiliate partner to get started.
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[50px]">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={toggleSelectAll}
                          >
                            {selectedAffiliates.size === affiliates.length ? (
                              <CheckSquare className="h-4 w-4" />
                            ) : (
                              <Square className="h-4 w-4" />
                            )}
                          </Button>
                        </TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Discount Code</TableHead>
                        <TableHead>Referrals</TableHead>
                        <TableHead>Revenue</TableHead>
                        <TableHead>Commission</TableHead>
                        <TableHead>Tier</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="w-[50px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {affiliates.map((affiliate) => (
                        <TableRow key={affiliate.id}>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() => toggleSelectAffiliate(affiliate.id)}
                            >
                              {selectedAffiliates.has(affiliate.id) ? (
                                <CheckSquare className="h-4 w-4" />
                              ) : (
                                <Square className="h-4 w-4" />
                              )}
                            </Button>
                          </TableCell>
                          <TableCell className="font-medium">{affiliate.name}</TableCell>
                          <TableCell>
                            <code className="px-2 py-1 bg-muted rounded text-sm">
                              {affiliate.discountCode}
                            </code>
                          </TableCell>
                          <TableCell>{affiliate.referralCount}</TableCell>
                          <TableCell>{formatCurrency(affiliate.totalRevenue)}</TableCell>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-semibold text-primary">
                                {formatCurrency(affiliate.totalCommissions)}
                              </span>
                              {affiliate.unpaidCommissions > 0 && (
                                <span className="text-xs text-muted-foreground">
                                  Unpaid: {formatCurrency(affiliate.unpaidCommissions)}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={affiliate.currentTier === 1 ? "default" : "secondary"}>
                              Tier {affiliate.currentTier} ({affiliate.currentCommissionRate?.toFixed(1) || affiliate.commissionRateTier1}%)
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={affiliate.isActive ? "default" : "secondary"}>
                              {affiliate.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <span className="sr-only">Open menu</span>
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => {
                                    setSelectedAffiliate(affiliate.discountCode)
                                    setActiveTab("referrals")
                                  }}
                                >
                                  View Referrals
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => {
                                    const url = typeof window !== "undefined" ? `${window.location.origin}/?discount=${encodeURIComponent(affiliate.discountCode)}` : ""
                                    if (url && navigator.clipboard?.writeText) {
                                      navigator.clipboard.writeText(url)
                                      showToast("Homepage link with discount copied", "success")
                                    }
                                  }}
                                >
                                  <Copy className="mr-2 h-4 w-4" />
                                  Copy homepage link (with discount)
                                </DropdownMenuItem>
                                {affiliate.trackingLink && (
                                  <>
                                    <DropdownMenuItem
                                      onClick={() => affiliate.trackingLink && copyTrackingLink(affiliate.trackingLink)}
                                    >
                                      <Copy className="mr-2 h-4 w-4" />
                                      Copy Tracking Link
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => affiliate.trackingLink && window.open(affiliate.trackingLink, "_blank")}
                                    >
                                      <ExternalLink className="mr-2 h-4 w-4" />
                                      Open Tracking Page
                                    </DropdownMenuItem>
                                  </>
                                )}
                                <DropdownMenuItem onClick={() => handleEditAffiliate(affiliate)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleTogglePause(affiliate)}>
                                  {affiliate.isActive ? (
                                    <>
                                      <Pause className="mr-2 h-4 w-4" />
                                      Pause
                                    </>
                                  ) : (
                                    <>
                                      <Play className="mr-2 h-4 w-4" />
                                      Activate
                                    </>
                                  )}
                                </DropdownMenuItem>
                                {affiliate.unpaidCommissions > 0 && (
                                  <DropdownMenuItem onClick={() => handleMarkAsPaid(affiliate)}>
                                    <DollarSign className="mr-2 h-4 w-4" />
                                    Mark as Paid (${affiliate.unpaidCommissions.toFixed(2)})
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  onClick={() => {
                                    setAffiliateToDelete(affiliate.id)
                                    setDeleteConfirmOpen(true)
                                  }}
                                  className="text-destructive"
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="referrals" className="space-y-4">
          {loading ? (
            <Card>
              <CardContent className="pt-6">
                <Skeleton className="h-64 w-full" />
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>
                      {selectedAffiliate ? `Referrals for: ${selectedAffiliate}` : "All Referrals"}
                    </CardTitle>
                    <CardDescription>
                      {selectedAffiliate 
                        ? "Payments attributed to this discount code"
                        : "All payments with affiliate discount codes"}
                    </CardDescription>
                  </div>
                  {selectedAffiliate && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedAffiliate(null)}
                    >
                      Clear Filter
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {filteredReferrals.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No referrals found.
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Affiliate</TableHead>
                        <TableHead>Buyer</TableHead>
                        <TableHead>Plan</TableHead>
                        <TableHead>Price Paid (Discounted)</TableHead>
                        <TableHead>Commission</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredReferrals.map((referral) => {
                        // Commission is already calculated in the API based on discounted price (amount_paid)
                        // amount_paid is the price after discount code is applied
                        // Commission is calculated on this discounted price
                        const amountPaid = parseFloat(referral.amount_paid.toString())
                        const amountOriginal = referral.amount_original ? parseFloat(referral.amount_original.toString()) : null
                        const commission = referral.commission || 0
                        const displayAmount = getDisplayAmount(amountPaid, referral.plan_id ?? null, referral.billing_interval ?? null)

                        return (
                          <TableRow key={referral.id}>
                            <TableCell>{formatDate(referral.payment_date)}</TableCell>
                            <TableCell>
                              <div className="font-medium">{referral.affiliateName}</div>
                              <code className="text-xs text-muted-foreground">
                                {referral.discount_code}
                              </code>
                            </TableCell>
                            <TableCell>
                              <div className="text-sm">
                                <div className="font-medium">{referral.userName}</div>
                                <div className="text-muted-foreground text-xs">
                                  {referral.userEmail}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">
                                {referral.plan_id} ({referral.billing_interval})
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="font-medium">
                                {formatCurrency(displayAmount)}
                              </div>
                              {amountOriginal && amountOriginal !== amountPaid && (
                                <div className="text-xs text-muted-foreground line-through">
                                  {formatCurrency(amountOriginal)}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="font-semibold text-primary">
                              {formatCurrency(commission)}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Create Affiliate Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Affiliate Partner</DialogTitle>
            <DialogDescription>
              Create a new affiliate partner. The discount code will be used for both discount and tracking.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Affiliate Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Youtuber XYZ"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="discount-code">Discount Code *</Label>
              <Input
                id="discount-code"
                placeholder="e.g., YOUTUBE20"
                value={formData.discountCode}
                onChange={(e) => setFormData({ ...formData, discountCode: e.target.value.toUpperCase() })}
              />
              <p className="text-xs text-muted-foreground">
                <strong>Important:</strong> You must create this discount code in your Dodo Payments dashboard FIRST before creating the affiliate here. Enter the exact code name (case-insensitive).
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="tier1-rate">Tier 1 Commission % *</Label>
                <Input
                  id="tier1-rate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={formData.commissionRateTier1}
                  onChange={(e) => setFormData({ ...formData, commissionRateTier1: parseFloat(e.target.value) || 0 })}
                />
                <p className="text-xs text-muted-foreground">
                  Commission rate for first {formData.tier1Threshold} active subscribers
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="tier1-threshold">Tier 1 Threshold</Label>
                <Input
                  id="tier1-threshold"
                  type="number"
                  min="1"
                  value={formData.tier1Threshold}
                  onChange={(e) => setFormData({ ...formData, tier1Threshold: parseInt(e.target.value) || 100 })}
                />
                <p className="text-xs text-muted-foreground">
                  Number of active subscribers before moving to next tier
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tier2-rate">Tier 2 Commission % (Additional per tier)</Label>
              <Input
                id="tier2-rate"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={formData.commissionRateTier2 || ""}
                onChange={(e) => setFormData({ 
                  ...formData, 
                  commissionRateTier2: e.target.value ? parseFloat(e.target.value) : null 
                })}
                placeholder="e.g., 5 (means +5% every 100 active subscribers)"
              />
              <p className="text-xs text-muted-foreground">
                Additional commission % per tier. Example: If Tier 1 is 20% and Tier 2 is 5%, then:
                <br />• First 100 active: 20%
                <br />• Next 100 active: 25% (20% + 5%)
                <br />• Next 100 active: 30% (20% + 10%)
                <br />Only counts ACTIVE subscriptions. Leave empty for flat rate.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Textarea
                id="notes"
                placeholder="Internal notes about this affiliate..."
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateAffiliate} disabled={!formData.name.trim() || !formData.discountCode.trim()}>
              Create Affiliate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Affiliate Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Affiliate Partner</DialogTitle>
            <DialogDescription>
              Update affiliate information and commission rates.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Affiliate Name *</Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-discount-code">Discount Code *</Label>
              <Input
                id="edit-discount-code"
                value={formData.discountCode}
                onChange={(e) => setFormData({ ...formData, discountCode: e.target.value.toUpperCase() })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-tier1-rate">Tier 1 Commission % *</Label>
                <Input
                  id="edit-tier1-rate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={formData.commissionRateTier1}
                  onChange={(e) => setFormData({ ...formData, commissionRateTier1: parseFloat(e.target.value) || 0 })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-tier1-threshold">Tier 1 Threshold</Label>
                <Input
                  id="edit-tier1-threshold"
                  type="number"
                  min="1"
                  value={formData.tier1Threshold}
                  onChange={(e) => setFormData({ ...formData, tier1Threshold: parseInt(e.target.value) || 100 })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-tier2-rate">Tier 2 Commission % (Optional)</Label>
              <Input
                id="edit-tier2-rate"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={formData.commissionRateTier2 || ""}
                onChange={(e) => setFormData({ 
                  ...formData, 
                  commissionRateTier2: e.target.value ? parseFloat(e.target.value) : null 
                })}
                placeholder="Leave empty if no tier 2"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-notes">Notes (Optional)</Label>
              <Textarea
                id="edit-notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setIsEditDialogOpen(false)
              setEditingAffiliate(null)
            }}>
              Cancel
            </Button>
            <Button onClick={handleUpdateAffiliate} disabled={!formData.name.trim() || !formData.discountCode.trim()}>
              Update Affiliate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        onConfirm={async () => {
          if (affiliateToDelete === "bulk") {
            await handleBulkDelete()
          } else if (affiliateToDelete) {
            await handleDeleteAffiliate(affiliateToDelete)
          }
        }}
        title={
          affiliateToDelete === "bulk"
            ? `Delete ${selectedAffiliates.size} Affiliate(s)?`
            : "Delete Affiliate?"
        }
        description={
          affiliateToDelete === "bulk"
            ? `Are you sure you want to delete ${selectedAffiliates.size} selected affiliate(s)? This will remove them from the system and stop counting commissions for any active subscribers. This action cannot be undone.`
            : "Are you sure you want to delete this affiliate? This will remove them from the system and stop counting commissions for any active subscribers. This action cannot be undone."
        }
        confirmText={isDeleting ? "Deleting..." : "Delete"}
        variant="destructive"
        isLoading={isDeleting}
      />
    </div>
  )
}
