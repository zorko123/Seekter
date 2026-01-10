"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { SearchableSelect } from "@/components/app/SearchableSelect"
import { updateSettings } from "@/lib/api/settings"
import { useSettings } from "@/lib/swr/hooks"
import { showToast } from "@/lib/utils/toast"
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip"
import { Info } from "lucide-react"
import type { AIModel } from "@/lib/seekter/types"

// Platform options for settings
const platformOptions = [
  { value: "all", label: "Any" },
  { value: "Webflow", label: "Webflow" },
  { value: "WordPress", label: "WordPress" },
  { value: "Wix", label: "Wix" },
  { value: "Framer", label: "Framer" },
  { value: "Squarespace", label: "Squarespace" },
  { value: "Shopify", label: "Shopify" },
  { value: "Bubble", label: "Bubble" },
  { value: "Adalo", label: "Adalo" },
  { value: "Glide", label: "Glide" },
  { value: "Softr", label: "Softr" },
  { value: "Carrd", label: "Carrd" },
  { value: "Notion", label: "Notion" },
  { value: "Airtable", label: "Airtable" },
  { value: "Zapier", label: "Zapier" },
  { value: "Make", label: "Make (Integromat)" },
  { value: "Drupal", label: "Drupal" },
  { value: "Joomla", label: "Joomla" },
  { value: "Magento", label: "Magento" },
  { value: "PrestaShop", label: "PrestaShop" },
  { value: "WooCommerce", label: "WooCommerce" },
  { value: "BigCommerce", label: "BigCommerce" },
  { value: "Ghost", label: "Ghost" },
  { value: "Strapi", label: "Strapi" },
  { value: "Contentful", label: "Contentful" },
  { value: "Sanity", label: "Sanity" },
  { value: "Other", label: "Other" },
]

// Focus area options for AI preferences
const focusAreaOptions = [
  { value: "all", label: "All Areas" },
  { value: "design", label: "Design" },
  { value: "performance", label: "Performance" },
  { value: "seo", label: "SEO" },
  { value: "conversion", label: "Conversion" },
  { value: "mobile", label: "Mobile Optimization" },
  { value: "accessibility", label: "Accessibility" },
  { value: "security", label: "Security" },
  { value: "content", label: "Content Strategy" },
  { value: "branding", label: "Branding" },
  { value: "user-experience", label: "User Experience (UX)" },
  { value: "user-interface", label: "User Interface (UI)" },
  { value: "ecommerce", label: "E-commerce" },
  { value: "analytics", label: "Analytics & Tracking" },
  { value: "integration", label: "Third-party Integrations" },
  { value: "maintenance", label: "Maintenance & Updates" },
  { value: "migration", label: "Platform Migration" },
  { value: "speed", label: "Page Speed" },
  { value: "hosting", label: "Hosting & Infrastructure" },
]

// AI Model options with descriptions (OpenAI only)
const aiModelOptions: Array<{
  value: AIModel
  label: string
  description?: string
  badge?: string
}> = [
  {
    value: "gpt-5.2-pro",
    label: "GPT-5.2 Pro",
    description: "Latest and most capable model. Best for complex lead analysis and detailed insights.",
    badge: "Latest & Best",
  },
  {
    value: "gpt-5.2",
    label: "GPT-5.2",
    description: "High-performance model for accurate lead scoring and comprehensive analysis.",
  },
  {
    value: "gpt-5.2-mini",
    label: "GPT-5.2 Mini",
    description: "Fast and efficient for quick insights. Great for high-volume lead processing.",
  },
  {
    value: "gpt-4.1",
    label: "GPT-4.1",
    description: "Reliable model with proven performance for consistent lead analysis.",
  },
  {
    value: "gpt-4.1-mini",
    label: "GPT-4.1 Mini",
    description: "Quick responses for rapid lead qualification and basic insights.",
  },
  {
    value: "auto",
    label: "Auto",
  },
]

// Get label for a model value
function getModelLabel(value: string): string {
  const model = aiModelOptions.find((m) => m.value === value)
  return model?.label || value
}

export default function SettingsPage() {
  // Use SWR for settings - cached and deduplicated
  const { settings, isLoading, mutate: mutateSettings } = useSettings()
  
  const initializedRef = useRef(false)
  
  const [defaultPlatform, setDefaultPlatform] = useState("all")
  const [focusArea, setFocusArea] = useState("all")
  const [defaultMaxResults, setDefaultMaxResults] = useState(20)
  const [aiTone, setAiTone] = useState("professional")
  const [aiModel, setAiModel] = useState<AIModel>("auto")
  const [isSavingSearch, setIsSavingSearch] = useState(false)
  const [isSavingAI, setIsSavingAI] = useState(false)

  // Initialize local state from SWR only once
  useEffect(() => {
    if (settings && !initializedRef.current) {
      initializedRef.current = true
      setDefaultMaxResults(Math.min(20, settings.defaultMaxResults))
      setDefaultPlatform(settings.defaultPlatform || "all")
      setAiTone(settings.aiTone)
      setFocusArea(settings.aiFocusArea)
      // Map old model names to new ones
      const modelMapping: Record<string, AIModel> = {
        "gpt-5.2-chat-latest": "gpt-5.2",
        "gpt-5.2-instant": "gpt-5.2-mini",
        "gpt-5.2-thinking": "gpt-5.2-pro",
        "gpt-4o": "gpt-4.1",
        "gpt-4-turbo": "gpt-4.1",
        "auto": "gpt-5.2-pro",
      }
      const savedModel = settings.aiModel as string
      const mappedModel = modelMapping[savedModel] || savedModel
      // Validate the model exists in our options
      const validModel = aiModelOptions.find(m => m.value === mappedModel)
      setAiModel(validModel ? mappedModel as AIModel : "auto")
    }
  }, [settings])

  const handleSaveSearchPreferences = async () => {
    setIsSavingSearch(true)
    try {
      await updateSettings({
        defaultMaxResults,
        defaultPlatform: defaultPlatform !== "all" ? defaultPlatform : null,
      })
      // Update SWR cache
      mutateSettings()
      showToast("Search preferences saved successfully", "success")
    } catch (error) {
      console.error("Failed to save search preferences:", error)
      showToast("Failed to save search preferences. Please try again.", "error")
    } finally {
      setIsSavingSearch(false)
    }
  }

  const handleSaveAIPreferences = async () => {
    setIsSavingAI(true)
    try {
      await updateSettings({
        aiTone,
        aiFocusArea: focusArea,
        aiModel,
      })
      // Update SWR cache
      mutateSettings()
      showToast("AI preferences saved successfully", "success")
    } catch (error) {
      console.error("Failed to save AI preferences:", error)
      showToast("Failed to save AI preferences. Please try again.", "error")
    } finally {
      setIsSavingAI(false)
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Manage your account and preferences</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Account Details</CardTitle>
            <CardDescription>Your account information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="your@email.com" defaultValue="" className="w-full" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" placeholder="Your name" defaultValue="" className="w-full" />
            </div>
            <Button className="w-full">Save Changes</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Subscription & Limits</CardTitle>
            <CardDescription>Your current plan and usage</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Current Plan</p>
                <p className="text-sm text-muted-foreground">Free Tier</p>
              </div>
              <Badge>Free</Badge>
            </div>
            <Separator />
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm">Searches per month</span>
                <span className="text-sm font-medium">10 / 10</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Saved leads</span>
                <span className="text-sm font-medium">Unlimited</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">AI Insights</span>
                <span className="text-sm font-medium">50 / 50</span>
              </div>
            </div>
            <Button variant="outline" className="w-full">
              Upgrade Plan
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Search Preferences</CardTitle>
            <CardDescription>Default search settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="default-results">Default Max Results</Label>
              <Input
                id="default-results"
                type="number"
                min="1"
                max="20"
                value={defaultMaxResults}
                onChange={(e) => {
                  const value = Number(e.target.value)
                  setDefaultMaxResults(Math.min(20, Math.max(1, value)))
                }}
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="default-platform">Default Platform Filter</Label>
              <SearchableSelect
                id="default-platform"
                options={platformOptions}
                value={defaultPlatform}
                onValueChange={setDefaultPlatform}
                placeholder="Any"
                searchPlaceholder="Search platforms..."
                emptyMessage="No platform found."
                className="w-full"
              />
            </div>
            <Button 
              className="w-full" 
              onClick={handleSaveSearchPreferences}
              disabled={isSavingSearch || isLoading}
            >
              {isSavingSearch ? "Saving..." : "Save Preferences"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>AI Insights Preferences</CardTitle>
            <CardDescription>Customize AI-generated insights</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ai-tone">Tone</Label>
              <Select value={aiTone} onValueChange={setAiTone}>
                <SelectTrigger id="ai-tone" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="professional">Professional</SelectItem>
                  <SelectItem value="friendly">Friendly</SelectItem>
                  <SelectItem value="casual">Casual</SelectItem>
                  <SelectItem value="formal">Formal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ai-focus">Focus Area</Label>
              <SearchableSelect
                id="ai-focus"
                options={focusAreaOptions}
                value={focusArea}
                onValueChange={setFocusArea}
                placeholder="All Areas"
                searchPlaceholder="Search focus areas..."
                emptyMessage="No focus area found."
                className="w-full"
              />
            </div>
            <Separator />
            <div className="space-y-2">
              <Label htmlFor="ai-model">AI Model</Label>
              <TooltipProvider delayDuration={0}>
                <Select
                  value={aiModel}
                  onValueChange={(value) => setAiModel(value as AIModel)}
                >
                  <SelectTrigger id="ai-model" className="w-full">
                    <SelectValue placeholder="Select a model">
                      {getModelLabel(aiModel)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {aiModelOptions.map((model) => (
                      <SelectItem key={model.value} value={model.value}>
                        <div className="flex items-center gap-2">
                          <span>{model.label}</span>
                          {model.badge && (
                            <Badge variant="secondary" className="text-xs">
                              {model.badge}
                            </Badge>
                          )}
                          {model.description && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex">
                                  <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent side="right" className="max-w-xs">
                                <p>{model.description}</p>
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </TooltipProvider>
            </div>
            <Button 
              className="w-full" 
              onClick={handleSaveAIPreferences}
              disabled={isSavingAI || isLoading}
            >
              {isSavingAI ? "Saving..." : "Save Preferences"}
            </Button>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Data Export</CardTitle>
            <CardDescription>Export your data</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Export All Data</p>
                <p className="text-sm text-muted-foreground">
                  Download all your leads, searches, and outreach data
                </p>
              </div>
              <Button variant="outline" disabled>
                Export (Coming Soon)
              </Button>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Export Leads Only</p>
                <p className="text-sm text-muted-foreground">
                  Download your saved leads as CSV
                </p>
              </div>
              <Button variant="outline" disabled>
                Export (Coming Soon)
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
