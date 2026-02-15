import useSWR, { mutate } from "swr"
import type { UserSettings } from "@/lib/api/settings"
import type { Lead, AiInsight, SavedSearch } from "@/lib/seekter/types"

// Settings hook
export function useSettings() {
  const { data, error, isLoading, mutate: mutateSettings } = useSWR<{ settings: UserSettings }>(
    "/api/settings",
    {
      dedupingInterval: 0, // No caching
      revalidateOnMount: true,
    }
  )

  return {
    settings: data?.settings,
    isLoading,
    isError: error,
    mutate: mutateSettings,
  }
}

// Leads hook - for saved leads page
export function useLeads(filters?: {
  source?: string
  status?: string
  searchQuery?: string
  tag?: string
}) {
  const params = new URLSearchParams()
  if (filters?.source && filters.source !== "all") params.set("source", filters.source)
  if (filters?.status && filters.status !== "all") params.set("status", filters.status)
  if (filters?.searchQuery) params.set("searchQuery", filters.searchQuery)
  if (filters?.tag) params.set("tag", filters.tag)

  const queryString = params.toString()
  const url = `/api/leads${queryString ? `?${queryString}` : ""}`

  const { data, error, isLoading, mutate: mutateLeads } = useSWR<{ leads: Lead[] }>(
    url,
    {
      dedupingInterval: 0, // No caching
    }
  )

  return {
    leads: data?.leads || [],
    isLoading,
    isError: error,
    mutate: mutateLeads,
  }
}

// Search results hook - for find-websites and find-clients pages
export function useSearchResults(source: "find-websites" | "find-clients") {
  const { data, error, isLoading, mutate: mutateResults } = useSWR<{ results: Lead[] }>(
    `/api/search-results?source=${source}`,
    {
      dedupingInterval: 0, // No caching
      revalidateOnFocus: true, // Refetch when tab regains focus
      revalidateOnReconnect: true, // Refetch on reconnect
      revalidateIfStale: true, // Always revalidate stale data
    }
  )

  return {
    results: data?.results || [],
    isLoading,
    isError: error,
    mutate: mutateResults,
  }
}

// Saved searches hook
export function useSavedSearches(source: "website" | "client") {
  const { data, error, isLoading, mutate: mutateSavedSearches } = useSWR<{ searches: SavedSearch[] }>(
    `/api/saved-searches?source=${source}`,
    {
      dedupingInterval: 0, // No caching
    }
  )

  return {
    savedSearches: data?.searches || [],
    isLoading,
    isError: error,
    mutate: mutateSavedSearches,
  }
}

// AI Insights hook
export function useAiInsights() {
  const { data, error, isLoading, mutate: mutateInsights } = useSWR<{ insights: AiInsight[] }>(
    "/api/ai-insights",
    {
      dedupingInterval: 0, // No caching
    }
  )

  return {
    insights: data?.insights || [],
    isLoading,
    isError: error,
    mutate: mutateInsights,
  }
}

// Rejected leads hook (user)
export function useRejectedLeads(stage?: string) {
  const params = new URLSearchParams()
  if (stage && stage !== "all") params.set("stage", stage)

  const queryString = params.toString()
  const url = `/api/rejected-leads${queryString ? `?${queryString}` : ""}`

  const { data, error, isLoading, mutate: mutateRejectedLeads } = useSWR<any[]>(
    url,
    {
      dedupingInterval: 0, // No caching
    }
  )

  return {
    rejectedLeads: data || [],
    isLoading,
    isError: error,
    mutate: mutateRejectedLeads,
  }
}

// Admin rejected leads hook (all users)
export function useAdminRejectedLeads(stage?: string, userId?: string) {
  const params = new URLSearchParams()
  // Don't add stage or userId to params - we want ALL leads for stats
  // Filtering will be done client-side

  const queryString = params.toString()
  const url = `/api/admin/rejected-leads${queryString ? `?${queryString}` : ""}`

  const { data, error, isLoading, mutate: mutateRejectedLeads } = useSWR<any[]>(
    url,
    {
      dedupingInterval: 0, // No caching
    }
  )

  return {
    rejectedLeads: data || [],
    isLoading,
    isError: error,
    mutate: mutateRejectedLeads,
  }
}

// Helper to invalidate specific caches
export const invalidateCache = {
  settings: () => mutate("/api/settings"),
  leads: () => mutate((key) => typeof key === "string" && key.startsWith("/api/leads"), undefined, { revalidate: true }),
  searchResults: (source?: string) => {
    if (source) {
      mutate(`/api/search-results?source=${source}`)
    } else {
      mutate((key) => typeof key === "string" && key.startsWith("/api/search-results"), undefined, { revalidate: true })
    }
  },
  savedSearches: (source?: string) => {
    if (source) {
      mutate(`/api/saved-searches?source=${source}`)
    } else {
      mutate((key) => typeof key === "string" && key.startsWith("/api/saved-searches"), undefined, { revalidate: true })
    }
  },
  aiInsights: () => mutate("/api/ai-insights"),
  rejectedLeads: () => mutate((key) => typeof key === "string" && key.startsWith("/api/rejected-leads"), undefined, { revalidate: true }),
  all: () => mutate(() => true, undefined, { revalidate: true }),
}

