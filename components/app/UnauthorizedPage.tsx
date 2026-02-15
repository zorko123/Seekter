"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Lock } from "lucide-react"

export default function UnauthorizedPage() {
  const router = useRouter()

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="flex flex-col items-center justify-center text-center space-y-6 max-w-md">
        {/* Large Status Code */}
        <h1 className="text-8xl font-bold">401</h1>
        
        {/* Primary Message */}
        <h2 className="text-2xl font-bold">Access Denied!</h2>
        
        {/* Descriptive Text */}
        <p className="text-muted-foreground">
          You don't have permission to access this page. This area is restricted to administrators only.
        </p>
        
        {/* Action Buttons */}
        <div className="flex gap-4 pt-4">
          <Button
            variant="outline"
            onClick={() => router.back()}
            className="min-w-[120px]"
          >
            Go Back
          </Button>
          <Button
            onClick={() => router.push("/")}
            className="min-w-[120px]"
          >
            Back to Home
          </Button>
        </div>
      </div>
    </div>
  )
}
