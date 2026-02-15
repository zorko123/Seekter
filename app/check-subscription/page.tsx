"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"

export default function CheckSubscriptionPage() {
  const router = useRouter()
  const { user } = useAuth()

  useEffect(() => {
    const checkAndRedirect = async () => {
      if (!user) {
        router.push("/sign-in")
        return
      }

      try {
        const response = await fetch("/api/subscription/has-active")
        if (response.ok) {
          const data = await response.json()
          if (data.hasActive) {
            router.push("/find-websites")
          } else {
            router.push("/pricing")
          }
        } else {
          // If check fails, default to pricing
          router.push("/pricing")
        }
      } catch (error) {
        console.error("Error checking subscription:", error)
        router.push("/pricing")
      }
    }

    checkAndRedirect()
  }, [user, router])

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-sm text-muted-foreground">Checking subscription...</div>
    </div>
  )
}
