"use client"

import { useState, useEffect, useRef } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { checkIsAdmin } from "@/lib/api/admin"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import UnauthorizedPage from "@/components/app/UnauthorizedPage"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Plus, Edit, Trash2, Eye, EyeOff, Save, X } from "lucide-react"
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
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"

interface MonetizationArticle {
  id: string
  title: string
  idea_score: string
  first_revenue: string
  revenue_potential: string
  content: string
  is_published: boolean
  created_at: string
  updated_at: string
}

export default function AdminMonetizationHubPage() {
  const { user, loading: authLoading } = useAuth()
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [isChecking, setIsChecking] = useState(true)
  const [articles, setArticles] = useState<MonetizationArticle[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [editingArticle, setEditingArticle] = useState<MonetizationArticle | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const hasCheckedAdmin = useRef(false)

  // Form state
  const [formData, setFormData] = useState({
    title: "",
    idea_score: "",
    first_revenue: "",
    revenue_potential: "",
    content: "",
    is_published: false,
  })

  useEffect(() => {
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
    if (isAdmin && !isChecking) {
      fetchArticles()
    }
  }, [isAdmin, isChecking])

  const fetchArticles = async () => {
    setIsLoading(true)
    try {
      const response = await fetch("/api/admin/monetization-hub")
      if (response.ok) {
        const data = await response.json()
        setArticles(data.articles || [])
      } else {
        showToast("Failed to fetch articles", "error")
      }
    } catch (error) {
      console.error("Error fetching articles:", error)
      showToast("Failed to fetch articles", "error")
    } finally {
      setIsLoading(false)
    }
  }

  const handleCreateNew = () => {
    setEditingArticle(null)
    setFormData({
      title: "",
      idea_score: "",
      first_revenue: "",
      revenue_potential: "",
      content: "",
      is_published: false,
    })
    setDeleteConfirmOpen(false)
    setEditDialogOpen(true)
  }

  const handleEdit = (article: MonetizationArticle) => {
    setEditingArticle(article)
    setFormData({
      title: article.title,
      idea_score: article.idea_score,
      first_revenue: article.first_revenue,
      revenue_potential: article.revenue_potential,
      content: article.content,
      is_published: article.is_published,
    })
    setEditDialogOpen(true)
  }

  const handleSave = async () => {
    if (!formData.title || !formData.idea_score || !formData.first_revenue || !formData.revenue_potential || !formData.content) {
      showToast("Please fill in all fields", "error")
      return
    }

    setIsSaving(true)
    try {
      const url = editingArticle
        ? `/api/admin/monetization-hub/${editingArticle.id}`
        : "/api/admin/monetization-hub"
      const method = editingArticle ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      if (response.ok) {
        showToast(
          editingArticle ? "Article updated successfully" : "Article created successfully",
          "success"
        )
        setEditDialogOpen(false)
        setEditingArticle(null)
        setFormData({
          title: "",
          idea_score: "",
          first_revenue: "",
          revenue_potential: "",
          content: "",
          is_published: false,
        })
        fetchArticles()
      } else {
        const data = await response.json()
        showToast(data.error || "Failed to save article", "error")
      }
    } catch (error) {
      console.error("Error saving article:", error)
      showToast("Failed to save article", "error")
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!editingArticle) return

    try {
      const response = await fetch(`/api/admin/monetization-hub/${editingArticle.id}`, {
        method: "DELETE",
      })

      if (response.ok) {
        showToast("Article deleted successfully", "success")
        setDeleteConfirmOpen(false)
        setEditDialogOpen(false)
        setEditingArticle(null)
        setFormData({
          title: "",
          idea_score: "",
          first_revenue: "",
          revenue_potential: "",
          content: "",
          is_published: false,
        })
        fetchArticles()
      } else {
        const data = await response.json()
        showToast(data.error || "Failed to delete article", "error")
      }
    } catch (error) {
      console.error("Error deleting article:", error)
      showToast("Failed to delete article", "error")
    }
  }

  const handleTogglePublish = async (article: MonetizationArticle) => {
    try {
      const response = await fetch(`/api/admin/monetization-hub/${article.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...article,
          is_published: !article.is_published,
        }),
      })

      if (response.ok) {
        showToast(
          article.is_published ? "Article unpublished" : "Article published",
          "success"
        )
        fetchArticles()
      } else {
        showToast("Failed to update article", "error")
      }
    } catch (error) {
      console.error("Error toggling publish:", error)
      showToast("Failed to update article", "error")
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
    <div className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Monetization Hub</h1>
          <p className="text-muted-foreground">
            Manage monetization articles for users
          </p>
        </div>
        <Button onClick={handleCreateNew}>
          <Plus className="mr-2 h-4 w-4" />
          New Article
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : articles.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center text-muted-foreground">
              <p>No articles yet. Create your first article to get started.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {articles.map((article) => (
            <Card key={article.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <CardTitle>{article.title}</CardTitle>
                      <Badge variant={article.is_published ? "default" : "secondary"}>
                        {article.is_published ? "Published" : "Draft"}
                      </Badge>
                    </div>
                    <CardDescription className="space-y-1">
                      <div>Idea Score: {article.idea_score}</div>
                      <div>First Revenue: {article.first_revenue}</div>
                      <div>Revenue Potential: {article.revenue_potential}</div>
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleTogglePublish(article)}
                      title={article.is_published ? "Unpublish" : "Publish"}
                    >
                      {article.is_published ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEdit(article)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingArticle(article)
                        setDeleteConfirmOpen(true)
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground line-clamp-3">
                  {article.content.replace(/\*\*(.*?)\*\*/g, "$1")}
                </div>
                <div className="text-xs text-muted-foreground mt-2">
                  Created: {new Date(article.created_at).toLocaleDateString()}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Edit/Create Dialog */}
      <Dialog 
        open={editDialogOpen} 
        onOpenChange={(open) => {
          setEditDialogOpen(open)
          if (!open) {
            // Reset form when dialog closes
            setEditingArticle(null)
            setFormData({
              title: "",
              idea_score: "",
              first_revenue: "",
              revenue_potential: "",
              content: "",
              is_published: false,
            })
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {editingArticle ? "Edit Article" : "Create New Article"}
            </DialogTitle>
            <DialogDescription>
              Fill in all fields to create a monetization article
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4 overflow-y-auto flex-1">
            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g., Offer Website Redesign Services"
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="idea_score">Idea Score *</Label>
                <Input
                  id="idea_score"
                  value={formData.idea_score}
                  onChange={(e) => setFormData({ ...formData, idea_score: e.target.value })}
                  placeholder="e.g., 8.5 / 10"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="first_revenue">First Revenue *</Label>
                <Input
                  id="first_revenue"
                  value={formData.first_revenue}
                  onChange={(e) => setFormData({ ...formData, first_revenue: e.target.value })}
                  placeholder="e.g., 1–2 weeks"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="revenue_potential">Revenue Potential *</Label>
                <Input
                  id="revenue_potential"
                  value={formData.revenue_potential}
                  onChange={(e) => setFormData({ ...formData, revenue_potential: e.target.value })}
                  placeholder="e.g., $2k–$8k / month"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="content">Content *</Label>
              <Textarea
                id="content"
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                placeholder="Write your monetization article here. Use **text** for bold formatting."
                rows={12}
                className="font-mono text-sm resize-y min-h-[200px] max-h-[400px] overflow-y-auto"
              />
              <p className="text-xs text-muted-foreground">
                Use **text** for bold formatting. Example: **This is bold**
              </p>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="is_published"
                checked={formData.is_published}
                onCheckedChange={(checked) => setFormData({ ...formData, is_published: checked === true })}
              />
              <Label htmlFor="is_published" className="cursor-pointer">
                Publish immediately
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            {editingArticle && (
              <Button
                variant="destructive"
                onClick={() => {
                  setEditDialogOpen(false)
                  setDeleteConfirmOpen(true)
                }}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </Button>
            )}
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete Article"
        description={`Are you sure you want to delete "${editingArticle?.title}"? This action cannot be undone.`}
        onConfirm={handleDelete}
      />
    </div>
  )
}
