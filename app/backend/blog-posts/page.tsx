"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { checkIsAdmin } from "@/lib/api/admin"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { RichTextEditor } from "@/components/app/RichTextEditor"
import UnauthorizedPage from "@/components/app/UnauthorizedPage"
import { showToast } from "@/lib/utils/toast"
import { FileText, Plus, Pencil, Trash2, Loader2, ExternalLink, Upload, MoreVertical } from "lucide-react"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"

interface BlogPost {
  id: string
  title: string
  paragraph: string | null
  body: string
  slug: string
  hero_image: string | null
  meta_title: string | null
  meta_description: string | null
  excerpt: string | null
  published_at: string | null
  status: string
  category: string
  tags: string[]
  created_at: string
  updated_at: string
}

const defaultPost = (): Partial<BlogPost> => ({
  title: "",
  paragraph: "",
  body: "",
  slug: "",
  hero_image: "",
  meta_title: "",
  meta_description: "",
  excerpt: "",
  published_at: null,
  status: "draft",
  category: "Blog",
  tags: [],
})

export default function AdminBlogPostsPage() {
  const { user, loading: authLoading } = useAuth()
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [posts, setPosts] = useState<BlogPost[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<Partial<BlogPost>>(defaultPost())
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [heroUploading, setHeroUploading] = useState(false)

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
    fetch("/api/admin/blog-posts")
      .then((r) => r.json())
      .then((data) => {
        setPosts(data.posts || [])
      })
      .catch(() => showToast("Failed to load posts", "error"))
      .finally(() => setLoading(false))
  }, [isAdmin])

  const openCreate = () => {
    setEditingId(null)
    setForm(defaultPost())
    setDialogOpen(true)
  }

  const openEdit = (post: BlogPost) => {
    setEditingId(post.id)
    setForm({
      title: post.title,
      paragraph: post.paragraph ?? "",
      body: post.body,
      slug: post.slug,
      hero_image: post.hero_image ?? "",
      meta_title: post.meta_title ?? "",
      meta_description: post.meta_description ?? "",
      excerpt: post.excerpt ?? "",
      published_at: post.published_at ?? null,
      status: post.status,
      category: post.category,
      tags: post.tags || [],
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
      const slug = (form.slug || "").trim().toLowerCase().replace(/\s+/g, "-")
      const payload = {
        ...form,
        slug,
        published_at:
          form.status === "published" ? (form.published_at || new Date().toISOString()) : null,
      }
      if (editingId) {
        const res = await fetch(`/api/admin/blog-posts/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
        if (!res.ok) throw new Error((await res.json()).error)
        showToast("Post updated", "success")
      } else {
        const res = await fetch("/api/admin/blog-posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
        if (!res.ok) throw new Error((await res.json()).error)
        showToast("Post created", "success")
      }
      setDialogOpen(false)
      setForm(defaultPost())
      setEditingId(null)
      const list = await fetch("/api/admin/blog-posts").then((r) => r.json())
      setPosts(list.posts || [])
    } catch (e: any) {
      showToast(e.message || "Failed to save", "error")
    } finally {
      setSaving(false)
    }
  }

  const handleHeroUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setHeroUploading(true)
    try {
      const formData = new FormData()
      formData.set("file", file)
      const res = await fetch("/api/admin/blog-posts/upload-hero", {
        method: "POST",
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Upload failed")
      setForm((f) => ({ ...f, hero_image: data.url }))
      showToast("Hero image uploaded", "success")
    } catch (err: any) {
      showToast(err.message || "Upload failed", "error")
    } finally {
      setHeroUploading(false)
      e.target.value = ""
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/admin/blog-posts/${deleteId}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Failed to delete")
      showToast("Post deleted", "success")
      setDeleteId(null)
      setPosts((p) => p.filter((x) => x.id !== deleteId))
    } catch {
      showToast("Failed to delete", "error")
    } finally {
      setDeleting(false)
    }
  }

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
          <h2 className="text-2xl font-bold tracking-tight">Blog Posts</h2>
          <p className="text-muted-foreground">Create and manage blog posts for your site.</p>
        </div>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" />
          New post
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All posts</CardTitle>
          <CardDescription>Draft and published posts</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : posts.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">No posts yet. Create one to get started.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Published</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {posts.map((post) => (
                  <TableRow key={post.id}>
                    <TableCell className="font-medium">{post.title}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{post.category}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={post.status === "published" ? "default" : "outline"}>
                        {post.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {post.published_at
                        ? new Date(post.published_at).toLocaleDateString()
                        : "—"}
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
                            <a href={`/blog/${post.slug}`} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="mr-2 h-4 w-4" />
                              View post
                            </a>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEdit(post)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setDeleteId(post.id)}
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
        <DialogContent className="max-h-[95vh] max-w-5xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit post" : "New post"}</DialogTitle>
            <DialogDescription>Fill in the fields below. Body supports rich text.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Title (H1)</Label>
                <Input
                  value={form.title || ""}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Post title"
                />
              </div>
              <div className="space-y-2">
                <Label>Slug</Label>
                <Input
                  value={form.slug || ""}
                  onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                  placeholder="url-slug"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Intro paragraph</Label>
              <Textarea
                value={form.paragraph || ""}
                onChange={(e) => setForm((f) => ({ ...f, paragraph: e.target.value }))}
                placeholder="Short intro below the title"
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label>Body (rich text)</Label>
              <RichTextEditor
                value={form.body || ""}
                onChange={(v) => setForm((f) => ({ ...f, body: v }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Hero image</Label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label className="flex cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm hover:bg-accent hover:text-accent-foreground">
                  <Upload className="h-4 w-4" />
                  {heroUploading ? "Uploading…" : "Upload image"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="sr-only"
                    disabled={heroUploading}
                    onChange={handleHeroUpload}
                  />
                </label>
                <span className="text-xs text-muted-foreground">or paste URL below</span>
              </div>
              {form.hero_image && (
                <div className="relative mt-2 inline-block">
                  <img
                    src={form.hero_image}
                    alt="Hero preview"
                    className="max-h-24 rounded-md border object-cover"
                  />
                </div>
              )}
              <Input
                value={form.hero_image || ""}
                onChange={(e) => setForm((f) => ({ ...f, hero_image: e.target.value }))}
                placeholder="https://... or upload above"
              />
              <p className="text-xs text-muted-foreground">
                Display: 21:9 aspect ratio · max 5MB · JPEG, PNG, WebP, GIF
              </p>
            </div>
            <div className="space-y-2">
              <Label>Excerpt</Label>
              <Textarea
                value={form.excerpt || ""}
                onChange={(e) => setForm((f) => ({ ...f, excerpt: e.target.value }))}
                placeholder="Short summary for cards"
                rows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Meta title</Label>
                <Input
                  value={form.meta_title || ""}
                  onChange={(e) => setForm((f) => ({ ...f, meta_title: e.target.value }))}
                  placeholder="SEO title"
                />
              </div>
              <div className="space-y-2">
                <Label>Category</Label>
                <Input
                  value={form.category || ""}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  placeholder="e.g. Development"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Meta description</Label>
              <Input
                value={form.meta_description || ""}
                onChange={(e) => setForm((f) => ({ ...f, meta_description: e.target.value }))}
                placeholder="SEO description"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={form.status || "draft"}
                  onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="published">Published</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.status === "published" && (
                <div className="space-y-2">
                  <Label>Published at</Label>
                  <Input
                    type="datetime-local"
                    value={
                      form.published_at
                        ? new Date(form.published_at).toISOString().slice(0, 16)
                        : new Date().toISOString().slice(0, 16)
                    }
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        published_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                      }))
                    }
                  />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label>Tags (comma-separated)</Label>
              <Input
                value={(form.tags || []).join(", ")}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    tags: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  }))
                }
                placeholder="tag1, tag2, tag3"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingId ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Delete post"
        description="Are you sure you want to delete this post? This cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={handleDelete}
        variant="destructive"
        isLoading={deleting}
      />
    </div>
  )
}
