"use client"

import { useState } from "react"
import { Bookmark, BookmarkCheck, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ConfirmDialog } from "@/components/app/ConfirmDialog"
import { saveSearch, deleteSavedSearch } from "@/lib/api/saved-searches"
import { useSavedSearches } from "@/lib/swr/hooks"
import { showToast } from "@/lib/utils/toast"
import type { SavedSearch, LeadSource, SearchCriteria } from "@/lib/seekter/types"

interface SavedSearchesProps {
  source: LeadSource
  onLoadSearch: (search: SavedSearch) => void
  currentCriteria?: SearchCriteria
}

export function SavedSearches({ source, onLoadSearch, currentCriteria }: SavedSearchesProps) {
  // Use SWR for saved searches - cached and deduplicated
  const { savedSearches, isLoading, mutate: mutateSavedSearches } = useSavedSearches(source)
  
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [searchToDelete, setSearchToDelete] = useState<string | null>(null)

  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [searchName, setSearchName] = useState("")

  const handleSave = async () => {
    if (!currentCriteria || !searchName.trim()) return

    try {
      // Save without auto-delete (set to null/never)
      await saveSearch(searchName, source, currentCriteria, null)
      // Refresh SWR cache
      mutateSavedSearches()
      setIsDialogOpen(false)
      setSearchName("")
      showToast("Search saved successfully", "success")
    } catch (error) {
      console.error("Failed to save search:", error)
      showToast("Failed to save search. Please try again.", "error")
    }
  }

  const confirmDelete = (searchId: string) => {
    setSearchToDelete(searchId)
    setDeleteConfirmOpen(true)
  }

  const handleDelete = async () => {
    if (!searchToDelete) return
    setDeletingId(searchToDelete)
    try {
      await deleteSavedSearch(searchToDelete)
      // Refresh SWR cache
      mutateSavedSearches()
      showToast("Search deleted", "success")
    } catch (error) {
      console.error("Failed to delete search:", error)
      showToast("Failed to delete search. Please try again.", "error")
    } finally {
      setDeletingId(null)
      setDeleteConfirmOpen(false)
      setSearchToDelete(null)
    }
  }

  // Get readable label for online presence
  const getOnlinePresenceLabel = (value?: string) => {
    if (!value) return null
    if (value === "has-online-presence") return "Has Presence"
    if (value === "no-online-presence") return "No Presence"
    return value
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>Saved Searches</Label>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm">
              <Bookmark className="mr-2 h-4 w-4" />
              Save Current
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Save Search</DialogTitle>
              <DialogDescription>
                Give this search a name to save it for later
              </DialogDescription>
            </DialogHeader>
              <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="search-name">Search Name</Label>
                <Input
                  id="search-name"
                  placeholder="e.g., NYC Restaurants - WordPress"
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave}>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      {savedSearches.length > 0 ? (
        <div className="pt-4">
          <Carousel className="w-full">
            <CarouselContent className="-ml-2">
              {savedSearches.map((search) => (
                <CarouselItem key={search.id} className="pl-2 basis-full">
                  <Card className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <BookmarkCheck className="h-4 w-4 text-primary shrink-0" />
                          <span className="font-medium text-sm truncate">{search.name}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {search.criteria.niche && (
                            <Badge variant="outline" className="text-xs">
                              {search.criteria.niche}
                            </Badge>
                          )}
                          {search.criteria.city && (
                            <Badge variant="outline" className="text-xs">
                              {search.criteria.city}
                            </Badge>
                          )}
                          {search.criteria.maxResults && (
                            <Badge variant="secondary" className="text-xs">
                              Max: {search.criteria.maxResults}
                            </Badge>
                          )}
                          {/* Show platform for website source */}
                          {source === "website" && search.criteria.platform && (
                            <Badge variant="secondary" className="text-xs">
                              {search.criteria.platform}
                            </Badge>
                          )}
                          {/* Show online presence for client source */}
                          {source === "client" && search.criteria.onlinePresence && (
                            <Badge variant="secondary" className="text-xs">
                              {getOnlinePresenceLabel(search.criteria.onlinePresence)}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onLoadSearch(search)}
                        >
                          Load
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => confirmDelete(search.id)}
                          disabled={deletingId === search.id}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                </CarouselItem>
              ))}
            </CarouselContent>
            {savedSearches.length > 1 && (
              <div className="flex mt-4 w-full">
                <CarouselPrevious className="relative left-0 top-0 translate-x-0 translate-y-0 flex-1 mr-1" />
                <CarouselNext className="relative right-0 top-0 translate-x-0 translate-y-0 flex-1 ml-1" />
              </div>
            )}
          </Carousel>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground pt-4">No saved searches yet</p>
      )}

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete Saved Search"
        description="Are you sure you want to delete this saved search? This action cannot be undone."
        confirmText="Delete"
        onConfirm={handleDelete}
        isLoading={deletingId !== null}
      />
    </div>
  )
}
