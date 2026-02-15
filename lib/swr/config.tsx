"use client"

import { SWRConfig } from "swr"
import { ReactNode } from "react"

// Default fetcher for SWR
const fetcher = async (url: string) => {
  const res = await fetch(url)
  if (!res.ok) {
    const error = new Error("An error occurred while fetching the data.")
    throw error
  }
  return res.json()
}

interface SWRProviderProps {
  children: ReactNode
}

export function SWRProvider({ children }: SWRProviderProps) {
  return (
    <SWRConfig
      value={{
        fetcher,
        // Disable all caching - always fetch fresh data
        revalidateOnFocus: false, // Don't refetch when tab regains focus
        revalidateOnReconnect: false, // Don't refetch on reconnect
        dedupingInterval: 0, // No deduplication - always make new requests
        
        // Cache settings
        keepPreviousData: false, // Don't show stale data
        
        // Error retry settings
        errorRetryCount: 2,
        errorRetryInterval: 5000,
        
        // Performance - always fetch fresh data
        revalidateIfStale: true, // Always revalidate stale data
        revalidateOnMount: true, // Fetch on initial mount
        // Disable cache by setting very short cache time
        refreshInterval: 0, // Don't auto-refresh
        shouldRetryOnError: true,
      }}
    >
      {children}
    </SWRConfig>
  )
}

