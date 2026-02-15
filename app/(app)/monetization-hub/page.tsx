"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import { Heart } from "lucide-react"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { useAuth } from "@/contexts/AuthContext"
import { showToast } from "@/lib/utils/toast"

interface MonetizationArticle {
  id: string
  title: string
  idea_score: string
  first_revenue: string
  revenue_potential: string
  content: string
  created_at: string
  likeCount?: number
  isLiked?: boolean
}

// Helper function to parse markdown-like bold formatting
function parseBoldText(text: string): React.ReactNode {
  const parts: React.ReactNode[] = []
  let lastIndex = 0
  const regex = /\*\*(.*?)\*\*/g
  let match

  while ((match = regex.exec(text)) !== null) {
    // Add text before the match
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index))
    }
    // Add bold text
    parts.push(<strong key={match.index}>{match[1]}</strong>)
    lastIndex = regex.lastIndex
  }

  // Add remaining text
  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex))
  }

  return parts.length > 0 ? <>{parts}</> : text
}

export default function MonetizationHubPage() {
  const [articles, setArticles] = useState<MonetizationArticle[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [likingArticleId, setLikingArticleId] = useState<string | null>(null)
  const { user } = useAuth()

  useEffect(() => {
    fetchArticles()
  }, [])

  const fetchArticles = async () => {
    setIsLoading(true)
    try {
      const response = await fetch("/api/monetization-hub")
      if (response.ok) {
        const data = await response.json()
        setArticles(data.articles || [])
      } else {
        console.error("Failed to fetch articles")
      }
    } catch (error) {
      console.error("Error fetching articles:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleLikeToggle = async (articleId: string, isLiked: boolean) => {
    if (!user) {
      showToast("Please sign in to like articles", "error")
      return
    }

    setLikingArticleId(articleId)
    try {
      const method = isLiked ? "DELETE" : "POST"
      const response = await fetch(`/api/monetization-hub/${articleId}/like`, {
        method,
      })

      if (response.ok) {
        const data = await response.json()
        // Update the article in the list
        setArticles((prev) =>
          prev.map((article) =>
            article.id === articleId
              ? {
                  ...article,
                  likeCount: data.likeCount,
                  isLiked: data.isLiked,
                }
              : article
          )
        )
      } else {
        const errorData = await response.json().catch(() => ({}))
        showToast(errorData.error || "Failed to update like", "error")
      }
    } catch (error) {
      console.error("Error toggling like:", error)
      showToast("Failed to update like", "error")
    } finally {
      setLikingArticleId(null)
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Monetization Hub</h1>
        <p className="text-muted-foreground">
          Discover ways to monetize the leads you find from websites and clients
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-6 w-3/4 mb-2" />
                <Skeleton className="h-4 w-1/2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-full mb-2" />
                <Skeleton className="h-4 w-full mb-2" />
                <Skeleton className="h-4 w-3/4" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : articles.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center text-muted-foreground">
              <p>No monetization articles available yet. Check back soon!</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {articles.map((article) => (
            <Card key={article.id} id={article.id}>
              <CardContent className="p-0">
                <Accordion type="single" collapsible className="w-full">
                  <AccordionItem value={article.id} className="border-none">
                    <div className="flex items-center justify-between px-6 py-4">
                      <AccordionTrigger className="flex-1 px-0 hover:no-underline">
                        <CardTitle className="text-xl font-semibold">{article.title}</CardTitle>
                      </AccordionTrigger>
                      <div className="flex items-center gap-2 ml-4" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          onClick={() => handleLikeToggle(article.id, article.isLiked || false)}
                          disabled={likingArticleId === article.id || !user}
                        >
                          <Heart
                            className={`h-4 w-4 transition-colors ${
                              article.isLiked
                                ? "fill-red-500 text-red-500"
                                : "text-muted-foreground hover:text-red-500"
                            }`}
                          />
                        </Button>
                        <span className="text-sm text-muted-foreground min-w-[20px] text-center">
                          {article.likeCount || 0}
                        </span>
                      </div>
                    </div>
                    <AccordionContent className="px-6 pb-6">
                      <div className="space-y-6">
                        <div className="grid grid-cols-3 gap-4">
                          <div className="space-y-1">
                            <p className="text-xs font-medium text-muted-foreground">Idea Score</p>
                            <p className="text-base font-semibold">{article.idea_score}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-xs font-medium text-muted-foreground">First Revenue</p>
                            <p className="text-base font-semibold">{article.first_revenue}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-xs font-medium text-muted-foreground">Revenue Potential</p>
                            <p className="text-base font-semibold">{article.revenue_potential}</p>
                          </div>
                        </div>
                        <Separator />
                        <div className="prose prose-sm dark:prose-invert max-w-none">
                          <div className="whitespace-pre-wrap text-sm leading-relaxed break-words">
                            {parseBoldText(article.content)}
                          </div>
                        </div>
                        <div className="text-xs text-muted-foreground pt-4 border-t">
                          Published: {new Date(article.created_at).toLocaleDateString("en-US", {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                          })}
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
