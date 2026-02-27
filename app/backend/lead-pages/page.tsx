"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { checkIsAdmin } from "@/lib/api/admin"
import { fetchLeads } from "@/lib/api/leads"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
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
import { ScrollArea } from "@/components/ui/scroll-area"
import UnauthorizedPage from "@/components/app/UnauthorizedPage"
import { showToast } from "@/lib/utils/toast"
import { Plus, Pencil, Trash2, Loader2, ExternalLink, MoreVertical, Flame } from "lucide-react"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"
import type { Lead } from "@/lib/seekter/types"
import type { LeadPageSignal } from "@/lib/supabase/queries/lead-pages"

interface LeadPage {
  id: string
  title: string
  paragraph: string | null
  slug: string
  lead_ids: string[]
  signal: LeadPageSignal | null
  is_expired: boolean
  created_at: string
  updated_at: string
}

const defaultSignal = (): LeadPageSignal => ({
  title: "",
  leadPotential: undefined,
  whyUrgent: "",
  target: "",
  serviceToSell: "",
  trending: false,
})

export default function AdminLeadPagesPage() {
  const { user, loading: authLoading } = useAuth()
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [pages, setPages] = useState<LeadPage[]>([])
  const [savedLeads, setSavedLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [leadsLoading, setLeadsLoading] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({
    title: "",
    paragraph: "",
    slug: "",
    lead_ids: [] as string[],
    signal: defaultSignal(),
    is_expired: false,
  })
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!user && !authLoading) {
      setIsAdmin(false)
      return
    }
    if (!user) return
    checkIsAdmin()
      .then(setIsAdmin)
      .catch(() => setIsAdmin(false))
  }, [user, authLoading])

  useEffect(() => {
    if (!isAdmin) return
    fetch("/api/admin/lead-pages")
      .then((r) => r.json())
      .then((data) => setPages(data.pages || []))
      .catch(() => showToast("Failed to load lead pages", "error"))
      .finally(() => setLoading(false))
  }, [isAdmin])

  useEffect(() => {
    if (!dialogOpen || !user) return
    setLeadsLoading(true)
    fetchLeads()
      .then(setSavedLeads)
      .catch(() => setSavedLeads([]))
      .finally(() => setLeadsLoading(false))
  }, [dialogOpen, user])

  const openCreate = () => {
    setEditingId(null)
    setForm({
      title: "",
      paragraph: "",
      slug: "",
      lead_ids: [],
      signal: defaultSignal(),
      is_expired: false,
    })
    setDialogOpen(true)
  }

  const openEdit = (page: LeadPage) => {
    setEditingId(page.id)
    setForm({
      title: page.title,
      paragraph: page.paragraph ?? "",
      slug: page.slug,
      lead_ids: page.lead_ids || [],
      signal: page.signal
        ? {
            title: page.signal.title ?? "",
            leadPotential: page.signal.leadPotential ?? undefined,
            whyUrgent: page.signal.whyUrgent ?? "",
            target: page.signal.target ?? "",
            serviceToSell: page.signal.serviceToSell ?? "",
            trending: page.signal.trending ?? false,
          }
        : defaultSignal(),
      is_expired: page.is_expired ?? false,
    })
    setDialogOpen(true)
  }

  const handleSave = async () => {
    if (!form.title || !form.slug) {
      showToast("Title and slug are required", "error")
      return
    }
    setSaving(true)
    try {
      const payload = {
        title: form.title,
        paragraph: form.paragraph || null,
        slug: form.slug.trim().toLowerCase().replace(/\s+/g, "-"),
        lead_ids: form.lead_ids,
        signal:
          form.signal?.title || form.signal?.whyUrgent || form.signal?.target || form.signal?.serviceToSell
            ? {
                ...form.signal,
                title: form.signal.title || undefined,
                leadPotential: form.signal.leadPotential ?? undefined,
                whyUrgent: form.signal.whyUrgent || undefined,
                target: form.signal.target || undefined,
                serviceToSell: form.signal.serviceToSell || undefined,
                trending: form.signal.trending ?? false,
              }
            : null,
        is_expired: form.is_expired,
      }
      if (editingId) {
        const res = await fetch(`/api/admin/lead-pages/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
        if (!res.ok) throw new Error((await res.json()).error)
        showToast("Lead page updated", "success")
      } else {
        const res = await fetch("/api/admin/lead-pages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
        if (!res.ok) throw new Error((await res.json()).error)
        showToast("Lead page created", "success")
      }
      setDialogOpen(false)
      setEditingId(null)
      const list = await fetch("/api/admin/lead-pages").then((r) => r.json())
      setPages(list.pages || [])
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Failed to save", "error")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/admin/lead-pages/${deleteId}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Failed to delete")
      showToast("Lead page deleted", "success")
      setDeleteId(null)
      setPages((p) => p.filter((x) => x.id !== deleteId))
    } catch {
      showToast("Failed to delete", "error")
    } finally {
      setDeleting(false)
    }
  }

  const toggleLead = (leadId: string) => {
    setForm((prev) => ({
      ...prev,
      lead_ids: prev.lead_ids.includes(leadId)
        ? prev.lead_ids.filter((id) => id !== leadId)
        : [...prev.lead_ids, leadId],
    }))
  }

  const baseUrl = typeof window !== "undefined" ? window.location.origin : ""

  if (authLoading || isAdmin === null) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-6">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!user || !isAdmin) {
    return <UnauthorizedPage />
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Lead Pages (Opportunity Runs)</h2>
          <p className="text-muted-foreground">
            Create public pages with a title, slug, urgency signal, and leads from your saved leads.
          </p>
        </div>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" />
          Create lead page
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All lead pages</CardTitle>
          <CardDescription>Public pages at /leads/[slug]</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : pages.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              No lead pages yet. Create one to share a run publicly.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Leads</TableHead>
                  <TableHead>Expired</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pages.map((page) => (
                  <TableRow key={page.id}>
                    <TableCell className="font-medium">{page.title}</TableCell>
                    <TableCell className="font-mono text-sm">{page.slug}</TableCell>
                    <TableCell>{page.lead_ids?.length ?? 0}</TableCell>
                    <TableCell>
                      {page.is_expired ? (
                        <span className="text-destructive text-sm">Yes</span>
                      ) : (
                        <span className="text-muted-foreground text-sm">No</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <span className="sr-only">Actions</span>
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <a
                              href={`${baseUrl}/leads/${page.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <ExternalLink className="mr-2 h-4 w-4" />
                              View page
                            </a>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEdit(page)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setDeleteId(page.id)}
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit lead page" : "Create lead page"}</DialogTitle>
            <DialogDescription>
              Set title, slug, and choose leads from your saved leads. Optionally add one urgency signal.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="space-y-2">
              <Label htmlFor="lp-title">Title (H1)</Label>
              <Input
                id="lp-title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Los Angeles Med Spas"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lp-paragraph">Paragraph (optional)</Label>
              <Textarea
                id="lp-paragraph"
                value={form.paragraph}
                onChange={(e) => setForm((f) => ({ ...f, paragraph: e.target.value }))}
                placeholder="Short intro text above the signal and leads."
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lp-slug">Slug (URL)</Label>
              <Input
                id="lp-slug"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                placeholder="e.g. la-med-spas"
              />
              <p className="text-xs text-muted-foreground">
                Page URL: /leads/{form.slug || "your-slug"}
              </p>
            </div>

            <div className="space-y-2">
              <Label>Urgency lead signal (optional)</Label>
              <div className="rounded-lg border p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-orange-500" />
                  <span className="text-sm font-medium">One signal card shown above the leads table</span>
                </div>
                <Input
                  placeholder="Signal title"
                  value={form.signal?.title ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      signal: { ...f.signal, title: e.target.value },
                    }))
                  }
                />
                <Input
                  placeholder="Lead potential (e.g. 8)"
                  type="number"
                  min={0}
                  max={10}
                  value={form.signal?.leadPotential ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      signal: {
                        ...f.signal,
                        leadPotential: e.target.value ? parseInt(e.target.value, 10) : undefined,
                      },
                    }))
                  }
                />
                <Textarea
                  placeholder="Why urgent"
                  value={form.signal?.whyUrgent ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      signal: { ...f.signal, whyUrgent: e.target.value },
                    }))
                  }
                  rows={2}
                />
                <Input
                  placeholder="Target (e.g. Mortgage brokers, Real estate agencies)"
                  value={form.signal?.target ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      signal: { ...f.signal, target: e.target.value },
                    }))
                  }
                />
                <Input
                  placeholder="Service to sell"
                  value={form.signal?.serviceToSell ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      signal: { ...f.signal, serviceToSell: e.target.value },
                    }))
                  }
                />
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="signal-trending"
                    checked={form.signal?.trending ?? false}
                    onCheckedChange={(checked) =>
                      setForm((f) => ({
                        ...f,
                        signal: { ...f.signal, trending: Boolean(checked) },
                      }))
                    }
                  />
                  <Label htmlFor="signal-trending" className="font-normal cursor-pointer">
                    Show &quot;Trending&quot; badge
                  </Label>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Leads (select from your saved leads)</Label>
              {leadsLoading ? (
                <div className="flex items-center gap-2 py-4 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading saved leads...
                </div>
              ) : savedLeads.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">
                  No saved leads. Save leads from Find Websites or Find Clients first.
                </p>
              ) : (
                <ScrollArea className="h-[200px] rounded-md border p-3">
                  <div className="space-y-2">
                    {savedLeads.map((lead) => (
                      <div key={lead.id} className="flex items-center space-x-2">
                        <Checkbox
                          id={`lp-lead-${lead.id}`}
                          checked={form.lead_ids.includes(lead.id)}
                          onCheckedChange={() => toggleLead(lead.id)}
                        />
                        <Label
                          htmlFor={`lp-lead-${lead.id}`}
                          className="text-sm font-normal cursor-pointer flex-1"
                        >
                          {lead.businessName} — {lead.location}
                        </Label>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
              {form.lead_ids.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  {form.lead_ids.length} lead{form.lead_ids.length !== 1 ? "s" : ""} selected
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="lp-expired"
                checked={form.is_expired}
                onCheckedChange={(checked) => setForm((f) => ({ ...f, is_expired: Boolean(checked) }))}
              />
              <Label htmlFor="lp-expired" className="font-normal cursor-pointer">
                Mark as expired (show &quot;Access Closed&quot;, notification form, and CTA instead of signal + leads)
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : editingId ? (
                "Update"
              ) : (
                "Create"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteId !== null}
        onOpenChange={(open) => !open && setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete lead page?"
        description="This cannot be undone. The public page will no longer be available."
        confirmLabel="Delete"
        variant="destructive"
        loading={deleting}
      />
    </div>
  )
}
