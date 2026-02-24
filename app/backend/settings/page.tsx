"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { checkIsAdmin } from "@/lib/api/admin"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import UnauthorizedPage from "@/components/app/UnauthorizedPage"
import { Settings, Loader2, FileText, Plus, Edit, Trash2, TrendingUp } from "lucide-react"
import { showToast } from "@/lib/utils/toast"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"

export default function AdminSettingsPage() {
  const { user, loading: authLoading } = useAuth()
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [isChecking, setIsChecking] = useState(true)
  const [systemStatus, setSystemStatus] = useState<{
    status: "operational" | "degraded" | "down"
    message: string
    updated_at: string
  } | null>(null)
  const [status, setStatus] = useState<"operational" | "degraded" | "down">("operational")
  const [message, setMessage] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  
  // Patch notes state
  const [patchNotes, setPatchNotes] = useState<any[]>([])
  const [isLoadingPatchNotes, setIsLoadingPatchNotes] = useState(false)
  const [patchNotesDialogOpen, setPatchNotesDialogOpen] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [editingPatchNote, setEditingPatchNote] = useState<any | null>(null)
  const [isSavingPatchNotes, setIsSavingPatchNotes] = useState(false)
  const [patchNotesFormData, setPatchNotesFormData] = useState({
    version: "",
    content: "",
    is_published: false,
  })

  // Navbar banner
  const [navbarBanner, setNavbarBanner] = useState<{
    content: string
    linkText: string
    linkUrl: string
    published: boolean
  }>({ content: "", linkText: "", linkUrl: "", published: false })
  const [isLoadingBanner, setIsLoadingBanner] = useState(false)
  const [isSavingBanner, setIsSavingBanner] = useState(false)

  // Trending niches (manual 6)
  type TrendingNicheDraft = {
    trendName: string
    leadPotential: number
    whyUrgent: string
    target: string
    serviceToSell: string
  }
  const emptyNiche = (): TrendingNicheDraft => ({
    trendName: "",
    leadPotential: 7,
    whyUrgent: "",
    target: "",
    serviceToSell: "",
  })
  const [trendingNiches, setTrendingNiches] = useState<TrendingNicheDraft[]>([])
  const [trendingNichesDialogOpen, setTrendingNichesDialogOpen] = useState(false)
  const [isLoadingTrendingNiches, setIsLoadingTrendingNiches] = useState(false)
  const [publishedNiches, setPublishedNiches] = useState<any[]>([])
  const [isPublishingNiches, setIsPublishingNiches] = useState(false)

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
    const fetchSystemStatus = async () => {
      try {
        const response = await fetch("/api/system-status")
        if (response.ok) {
          const data = await response.json()
          setSystemStatus(data)
          setStatus(data.status)
          setMessage(data.message)
        }
      } catch (error) {
        console.error("Failed to fetch system status:", error)
      } finally {
        setIsLoading(false)
      }
    }
    if (isAdmin) {
      fetchSystemStatus()
      fetchPatchNotes()
      fetchPublishedTrendingNiches()
      fetchNavbarBanner()
    }
  }, [isAdmin])

  const fetchNavbarBanner = async () => {
    setIsLoadingBanner(true)
    try {
      const res = await fetch("/api/site-settings?key=navbar_banner", { cache: "no-store" })
      if (res.ok) {
        const data = await res.json()
        const v = data?.value
        if (v && typeof v === "object") {
          setNavbarBanner({
            content: typeof v.content === "string" ? v.content : "",
            linkText: typeof v.linkText === "string" ? v.linkText : "",
            linkUrl: typeof v.linkUrl === "string" ? v.linkUrl : "",
            published: Boolean(v.published),
          })
        }
      }
    } catch {
      // ignore
    } finally {
      setIsLoadingBanner(false)
    }
  }

  const handleSaveNavbarBanner = async () => {
    setIsSavingBanner(true)
    try {
      const res = await fetch("/api/admin/site-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "navbar_banner",
          value: {
            content: navbarBanner.content.trim(),
            linkText: navbarBanner.linkText.trim(),
            linkUrl: navbarBanner.linkUrl.trim(),
            published: navbarBanner.published,
          },
        }),
      })
      if (res.ok) {
        showToast("Navbar banner saved", "success")
      } else {
        const data = await res.json()
        showToast(data.error || "Failed to save banner", "error")
      }
    } catch {
      showToast("Failed to save navbar banner", "error")
    } finally {
      setIsSavingBanner(false)
    }
  }

  const fetchPublishedTrendingNiches = async () => {
    setIsLoadingTrendingNiches(true)
    try {
      const res = await fetch("/api/trending-niches?t=" + Date.now(), { cache: "no-store" })
      if (res.ok) {
        const data = await res.json()
        setPublishedNiches(data.niches || [])
      }
    } catch {
      setPublishedNiches([])
    } finally {
      setIsLoadingTrendingNiches(false)
    }
  }

  const fetchPatchNotes = async () => {
    setIsLoadingPatchNotes(true)
    try {
      const response = await fetch("/api/admin/patch-notes")
      if (response.ok) {
        const data = await response.json()
        setPatchNotes(data.patchNotes || [])
      } else {
        showToast("Failed to fetch patch notes", "error")
      }
    } catch (error) {
      console.error("Error fetching patch notes:", error)
      showToast("Failed to fetch patch notes", "error")
    } finally {
      setIsLoadingPatchNotes(false)
    }
  }

  const openTrendingNichesDialog = () => {
    setTrendingNiches(publishedNiches.length >= 6
      ? publishedNiches.map((n: any) => ({
          trendName: n.niche || "",
          leadPotential: n.leadScore ?? 7,
          whyUrgent: n.reason || "",
          target: n.targetBusiness || "",
          serviceToSell: n.serviceToSell || "",
        }))
      : [emptyNiche()])
    setTrendingNichesDialogOpen(true)
  }

  const addAnotherTrendingNiche = () => {
    if (trendingNiches.length >= 6) return
    setTrendingNiches((prev) => [...prev, emptyNiche()])
  }

  const updateTrendingNiche = (index: number, field: keyof TrendingNicheDraft, value: string | number) => {
    setTrendingNiches((prev) => {
      const next = [...prev]
      next[index] = { ...next[index], [field]: value }
      return next
    })
  }

  const removeTrendingNiche = (index: number) => {
    setTrendingNiches((prev) => prev.filter((_, i) => i !== index))
  }

  const handlePublishTrendingNiches = async () => {
    const need = 6
    if (trendingNiches.length !== need) {
      showToast(`Add more niches until you have exactly ${need}`, "error")
      return
    }
    const invalid = trendingNiches.findIndex((n) => !n.trendName.trim())
    if (invalid >= 0) {
      showToast(`Niche ${invalid + 1}: trend name is required`, "error")
      return
    }
    setIsPublishingNiches(true)
    try {
      const res = await fetch("/api/admin/trending-niches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          niches: trendingNiches.map((n) => ({
            trendName: n.trendName.trim(),
            leadPotential: n.leadPotential,
            whyUrgent: n.whyUrgent.trim(),
            target: n.target.trim(),
            serviceToSell: n.serviceToSell.trim(),
          })),
        }),
      })
      if (!res.ok) {
        const data = await res.json()
        showToast(data.error || "Failed to publish", "error")
        return
      }
      showToast("Trending niches published. They will appear on the dashboard.", "success")
      setTrendingNichesDialogOpen(false)
      fetchPublishedTrendingNiches()
    } catch {
      showToast("Failed to publish trending niches", "error")
    } finally {
      setIsPublishingNiches(false)
    }
  }

  const handleCreatePatchNotes = () => {
    setEditingPatchNote(null)
    setPatchNotesFormData({
      version: "",
      content: "",
      is_published: false,
    })
    setPatchNotesDialogOpen(true)
  }

  const handleEditPatchNotes = (patchNote: any) => {
    setEditingPatchNote(patchNote)
    setPatchNotesFormData({
      version: patchNote.version,
      content: patchNote.content,
      is_published: patchNote.is_published,
    })
    setPatchNotesDialogOpen(true)
  }

  const handleSavePatchNotes = async () => {
    if (!patchNotesFormData.version || !patchNotesFormData.content) {
      showToast("Please fill in version and content", "error")
      return
    }

    setIsSavingPatchNotes(true)
    try {
      const url = editingPatchNote
        ? `/api/admin/patch-notes/${editingPatchNote.id}`
        : "/api/admin/patch-notes"
      const method = editingPatchNote ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patchNotesFormData),
      })

      if (response.ok) {
        showToast(
          editingPatchNote ? "Patch notes updated successfully" : "Patch notes created successfully",
          "success"
        )
        setPatchNotesDialogOpen(false)
        fetchPatchNotes()
      } else {
        const data = await response.json()
        showToast(data.error || "Failed to save patch notes", "error")
      }
    } catch (error) {
      console.error("Error saving patch notes:", error)
      showToast("Failed to save patch notes", "error")
    } finally {
      setIsSavingPatchNotes(false)
    }
  }

  const handleDeletePatchNotes = async () => {
    if (!editingPatchNote) return

    try {
      const response = await fetch(`/api/admin/patch-notes/${editingPatchNote.id}`, {
        method: "DELETE",
      })

      if (response.ok) {
        showToast("Patch notes deleted successfully", "success")
        setDeleteConfirmOpen(false)
        setPatchNotesDialogOpen(false)
        fetchPatchNotes()
      } else {
        const data = await response.json()
        showToast(data.error || "Failed to delete patch notes", "error")
      }
    } catch (error) {
      console.error("Error deleting patch notes:", error)
      showToast("Failed to delete patch notes", "error")
    }
  }

  const handleSaveStatus = async () => {
    if (!message.trim()) {
      showToast("Please enter a status message", "error")
      return
    }

    setIsSaving(true)
    try {
      const response = await fetch("/api/system-status", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, message: message.trim() }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Failed to update system status")
      }

      const data = await response.json()
      setSystemStatus(data)
      showToast("System status updated successfully", "success")
    } catch (error: any) {
      showToast(error.message || "Failed to update system status", "error")
    } finally {
      setIsSaving(false)
    }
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
      <Card>
        <CardHeader>
          <CardTitle>System Settings</CardTitle>
          <CardDescription>Configure system-wide settings</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold mb-4">System Status</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Manage the system status displayed on the help center page
                </p>
              </div>

              {isLoading ? (
                <div className="space-y-4">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="status">Status</Label>
                    <Select value={status} onValueChange={(value: any) => setStatus(value)}>
                      <SelectTrigger id="status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="operational">
                          <div className="flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full bg-green-500" />
                            Operational
                          </div>
                        </SelectItem>
                        <SelectItem value="degraded">
                          <div className="flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full bg-yellow-500" />
                            Degraded
                          </div>
                        </SelectItem>
                        <SelectItem value="down">
                          <div className="flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full bg-red-500" />
                            Down
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="message">Status Message</Label>
                    <Input
                      id="message"
                      placeholder="e.g., All systems operational"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                    />
                  </div>

                  {systemStatus && (
                    <div className="text-sm text-muted-foreground">
                      Last updated: {new Date(systemStatus.updated_at).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "numeric",
                        minute: "2-digit"
                      })}
                    </div>
                  )}

                  <Button onClick={handleSaveStatus} disabled={isSaving}>
                    {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save Status
                  </Button>
                </>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Navbar Banner</CardTitle>
          <CardDescription>Edit the banner text shown below the main navbar. You can add one link by setting &quot;Link text&quot; and &quot;Link URL&quot; — that text in your banner will become a link.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoadingBanner ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-4 w-24" />
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="banner-content">Banner text</Label>
                <Input
                  id="banner-content"
                  placeholder="e.g. Summer sale is on — get 20% off"
                  value={navbarBanner.content}
                  onChange={(e) => setNavbarBanner((b) => ({ ...b, content: e.target.value }))}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="banner-link-text">Link text (optional)</Label>
                  <Input
                    id="banner-link-text"
                    placeholder="e.g. Get 20% off"
                    value={navbarBanner.linkText}
                    onChange={(e) => setNavbarBanner((b) => ({ ...b, linkText: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">The exact phrase in your banner text that should be a link</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="banner-link-url">Link URL (optional)</Label>
                  <Input
                    id="banner-link-url"
                    placeholder="https://..."
                    value={navbarBanner.linkUrl}
                    onChange={(e) => setNavbarBanner((b) => ({ ...b, linkUrl: e.target.value }))}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="banner-published"
                  checked={navbarBanner.published}
                  onCheckedChange={(checked) => setNavbarBanner((b) => ({ ...b, published: Boolean(checked) }))}
                />
                <Label htmlFor="banner-published" className="cursor-pointer font-normal">Published (show banner on site)</Label>
              </div>
              <Button onClick={handleSaveNavbarBanner} disabled={isSavingBanner}>
                {isSavingBanner && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save banner
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Patch Notes</CardTitle>
              <CardDescription>Create and publish patch notes for all users</CardDescription>
            </div>
            <Button onClick={handleCreatePatchNotes}>
              <Plus className="mr-2 h-4 w-4" />
              New Patch Notes
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoadingPatchNotes ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : patchNotes.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No patch notes yet. Create your first patch notes to get started.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {patchNotes.map((patchNote) => (
                <Card key={patchNote.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <CardTitle className="text-lg">Version {patchNote.version}</CardTitle>
                          <Badge variant={patchNote.is_published ? "default" : "secondary"}>
                            {patchNote.is_published ? "Published" : "Draft"}
                          </Badge>
                        </div>
                        <CardDescription className="line-clamp-2">
                          {patchNote.content}
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditPatchNotes(patchNote)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingPatchNote(patchNote)
                            setDeleteConfirmOpen(true)
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Trending Niches Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Trending Niches
              </CardTitle>
              <CardDescription>
                Create and publish 6 trending niches shown on the dashboard. Publishing replaces the current set.
              </CardDescription>
            </div>
            <Button onClick={openTrendingNichesDialog}>
              <Plus className="mr-2 h-4 w-4" />
              Create / Edit
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoadingTrendingNiches ? (
            <div className="space-y-4">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : publishedNiches.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              <TrendingUp className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No trending niches published yet. Create 6 niches and click Publish.</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {publishedNiches.map((n: any, i: number) => (
                <Card key={i}>
                  <CardContent className="pt-4">
                    <p className="font-medium">{n.niche}</p>
                    {n.leadScore != null && (
                      <p className="text-xs text-muted-foreground mt-1">Lead potential: {n.leadScore}/10</p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Trending Niches Dialog */}
      <Dialog
        open={trendingNichesDialogOpen}
        onOpenChange={(open) => {
          setTrendingNichesDialogOpen(open)
          if (!open) setTrendingNiches([])
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>Trending Niches (6 total)</DialogTitle>
            <DialogDescription>
              Fill in each niche. Add another until you have 6, then click Publish. This will replace the current set on the dashboard.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4 overflow-y-auto flex-1 min-h-0">
            {trendingNiches.map((niche, index) => (
              <Card key={index}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">Niche {index + 1}</CardTitle>
                    {trendingNiches.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeTrendingNiche(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-2">
                    <Label>Trend name *</Label>
                    <Input
                      value={niche.trendName}
                      onChange={(e) => updateTrendingNiche(index, "trendName", e.target.value)}
                      placeholder="e.g. HIPAA compliance software"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Lead potential (1–10)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={10}
                      value={niche.leadPotential}
                      onChange={(e) => updateTrendingNiche(index, "leadPotential", parseInt(e.target.value, 10) || 7)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Why urgent</Label>
                    <Textarea
                      value={niche.whyUrgent}
                      onChange={(e) => updateTrendingNiche(index, "whyUrgent", e.target.value)}
                      placeholder="One short sentence"
                      rows={2}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Target business</Label>
                    <Input
                      value={niche.target}
                      onChange={(e) => updateTrendingNiche(index, "target", e.target.value)}
                      placeholder="e.g. Legal firms, compliance consultants"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Service to sell</Label>
                    <Input
                      value={niche.serviceToSell}
                      onChange={(e) => updateTrendingNiche(index, "serviceToSell", e.target.value)}
                      placeholder="e.g. Compliance audits, training"
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
            {trendingNiches.length < 6 && (
              <Button type="button" variant="outline" onClick={addAnotherTrendingNiche} className="w-full">
                <Plus className="mr-2 h-4 w-4" />
                Add another ({trendingNiches.length}/6)
              </Button>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTrendingNichesDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handlePublishTrendingNiches}
              disabled={trendingNiches.length !== 6 || trendingNiches.some((n) => !n.trendName.trim()) || isPublishingNiches}
            >
              {isPublishingNiches && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Publish (replaces current)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Patch Notes Dialog */}
      <Dialog 
        open={patchNotesDialogOpen} 
        onOpenChange={(open) => {
          setPatchNotesDialogOpen(open)
          if (!open) {
            setEditingPatchNote(null)
            setPatchNotesFormData({
              version: "",
              content: "",
              is_published: false,
            })
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {editingPatchNote ? "Edit Patch Notes" : "Create New Patch Notes"}
            </DialogTitle>
            <DialogDescription>
              Create patch notes that will be sent to all users as notifications
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4 overflow-y-auto flex-1 min-h-0">
            <div className="space-y-2">
              <Label htmlFor="version">Version *</Label>
              <Input
                id="version"
                value={patchNotesFormData.version}
                onChange={(e) => setPatchNotesFormData({ ...patchNotesFormData, version: e.target.value })}
                placeholder="e.g., 1.0.0, 2.1.3, etc."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="content">Content *</Label>
              <Textarea
                id="content"
                value={patchNotesFormData.content}
                onChange={(e) => setPatchNotesFormData({ ...patchNotesFormData, content: e.target.value })}
                placeholder="Write your patch notes here..."
                rows={12}
                className="resize-y min-h-[200px] max-h-[400px] overflow-y-auto"
              />
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="is_published"
                checked={patchNotesFormData.is_published}
                onCheckedChange={(checked) => setPatchNotesFormData({ ...patchNotesFormData, is_published: checked as boolean })}
              />
              <Label htmlFor="is_published" className="cursor-pointer">
                Publish immediately (sends notification to all users)
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPatchNotesDialogOpen(false)}>
              Cancel
            </Button>
            {editingPatchNote && (
              <Button
                variant="destructive"
                onClick={() => {
                  setPatchNotesDialogOpen(false)
                  setDeleteConfirmOpen(true)
                }}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </Button>
            )}
            <Button onClick={handleSavePatchNotes} disabled={isSavingPatchNotes}>
              {isSavingPatchNotes && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete Patch Notes"
        description={`Are you sure you want to delete patch notes version "${editingPatchNote?.version}"? This action cannot be undone.`}
        onConfirm={handleDeletePatchNotes}
      />
    </div>
  )
}
