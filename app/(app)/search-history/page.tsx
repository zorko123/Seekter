"use client"

import { useState, useEffect } from "react"
import { History, RefreshCw, Globe, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { fetchSearchHistory } from "@/lib/api/search"
import { fetchSettings, updateSettings } from "@/lib/api/settings"
import { showToast } from "@/lib/utils/toast"
import type { SearchRun } from "@/lib/seekter/types"

const AUTO_DELETE_OPTIONS = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "60", label: "60 days" },
  { value: "never", label: "Never" },
]

export default function SearchHistoryPage() {
  const [history, setHistory] = useState<SearchRun[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [autoDeleteDays, setAutoDeleteDays] = useState<string>("7")
  const [isUpdatingAutoDelete, setIsUpdatingAutoDelete] = useState(false)

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true)
      try {
        // Load settings to get auto-delete preference
        const settings = await fetchSettings()
        const deleteValue = settings.searchHistoryAutoDeleteDays === null 
          ? "never" 
          : (settings.searchHistoryAutoDeleteDays ?? 7).toString()
        setAutoDeleteDays(deleteValue)
        
        // Load history (auto-deletion happens server-side)
        const fetchedHistory = await fetchSearchHistory()
        setHistory(fetchedHistory)
      } catch (error) {
        console.error("Failed to load data:", error)
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [])

  const handleAutoDeleteChange = async (value: string) => {
    setIsUpdatingAutoDelete(true)
    try {
      const days = value === "never" ? null : parseInt(value)
      await updateSettings({ searchHistoryAutoDeleteDays: days })
      setAutoDeleteDays(value)
      
      // Reload history to apply any deletions
      const fetchedHistory = await fetchSearchHistory()
      setHistory(fetchedHistory)
      
      showToast("Auto-delete setting updated", "success")
    } catch (error) {
      console.error("Failed to update auto-delete setting:", error)
      showToast("Failed to update setting", "error")
    } finally {
      setIsUpdatingAutoDelete(false)
    }
  }

  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp)
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const handleRerun = (searchId: string) => {
    // TODO: Implement re-run functionality
    console.log("Re-running search:", searchId)
  }

  // Group searches by date
  const displayHistory = history.length > 0 ? history : []
  const groupedHistory = displayHistory.reduce((acc, search) => {
    const date = new Date(search.timestamp).toLocaleDateString()
    if (!acc[date]) {
      acc[date] = []
    }
    acc[date].push(search)
    return acc
  }, {} as Record<string, SearchRun[]>)

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Search History</h1>
        <p className="text-muted-foreground">View and re-run your previous searches</p>
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <History className="mb-4 h-12 w-12 text-muted-foreground animate-pulse" />
            <p className="text-center text-muted-foreground">Loading search history...</p>
          </CardContent>
        </Card>
      ) : displayHistory.length === 0 ? (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Previous Searches</CardTitle>
                <CardDescription>Grouped by date</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="auto-delete" className="text-sm text-muted-foreground whitespace-nowrap">
                  Auto delete after
                </Label>
                <Select
                  value={autoDeleteDays}
                  onValueChange={handleAutoDeleteChange}
                  disabled={isUpdatingAutoDelete}
                >
                  <SelectTrigger id="auto-delete" className="w-[100px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AUTO_DELETE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <History className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">No search history</h3>
            <p className="text-center text-muted-foreground">
              Your searches will appear here once you start searching
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Previous Searches</CardTitle>
                <CardDescription>Grouped by date</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="auto-delete" className="text-sm text-muted-foreground whitespace-nowrap">
                  Auto delete after
                </Label>
                <Select
                  value={autoDeleteDays}
                  onValueChange={handleAutoDeleteChange}
                  disabled={isUpdatingAutoDelete}
                >
                  <SelectTrigger id="auto-delete" className="w-[100px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AUTO_DELETE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              {Object.entries(groupedHistory).map(([date, searches]) => (
                <AccordionItem key={date} value={date}>
                  <AccordionTrigger>
                    <div className="flex items-center gap-4">
                      <span className="font-semibold">{date}</span>
                      <Badge variant="secondary">{searches.length} searches</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-4 pt-2">
                      {searches.map((search) => (
                        <Card key={search.id}>
                          <CardContent className="pt-6">
                            <div className="flex flex-col gap-4">
                              <div className="flex items-start justify-between">
                                <div className="flex items-center gap-3">
                                  {search.source === "website" ? (
                                    <Globe className="h-5 w-5 text-primary" />
                                  ) : (
                                    <Users className="h-5 w-5 text-primary" />
                                  )}
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <h4 className="font-semibold">
                                        {search.source === "website"
                                          ? "Find Websites"
                                          : "Find Clients"}
                                      </h4>
                                      <Badge variant="outline">{search.resultsCount} results</Badge>
                                    </div>
                                    <p className="text-sm text-muted-foreground">
                                      {formatDate(search.timestamp)}
                                    </p>
                                  </div>
                                </div>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleRerun(search.id)}
                                >
                                  <RefreshCw className="mr-2 h-4 w-4" />
                                  Re-run
                                </Button>
                              </div>

                              <Separator />

                              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                                {search.criteria.niche && (
                                  <div>
                                    <p className="text-xs text-muted-foreground">Niche</p>
                                    <p className="font-medium">{search.criteria.niche}</p>
                                  </div>
                                )}
                                {search.criteria.city && (
                                  <div>
                                    <p className="text-xs text-muted-foreground">City</p>
                                    <p className="font-medium">{search.criteria.city}</p>
                                  </div>
                                )}
                                <div>
                                  <p className="text-xs text-muted-foreground">Max Results</p>
                                  <p className="font-medium">{search.criteria.maxResults}</p>
                                </div>
                                {search.criteria.platform && (
                                  <div>
                                    <p className="text-xs text-muted-foreground">Platform</p>
                                    <p className="font-medium">{search.criteria.platform}</p>
                                  </div>
                                )}
                                {search.criteria.onlinePresence && (
                                  <div>
                                    <p className="text-xs text-muted-foreground">Online Presence</p>
                                    <p className="font-medium">
                                      {search.criteria.onlinePresence === "has-online-presence" 
                                        ? "Has online presence"
                                        : search.criteria.onlinePresence === "no-online-presence"
                                        ? "No online presence"
                                        : search.criteria.onlinePresence}
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
