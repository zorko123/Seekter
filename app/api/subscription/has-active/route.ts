import { NextRequest, NextResponse } from "next/server"
import { requireAuthServer } from "@/lib/auth/helpers"
import { hasActiveSubscription } from "@/lib/subscription/has-active-subscription"

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const hasActive = await hasActiveSubscription(userId)
    
    return NextResponse.json({ hasActive })
  } catch (error: any) {
    console.error("Error checking active subscription:", error)
    return NextResponse.json(
      { error: error.message || "Failed to check subscription status" },
      { status: 500 }
    )
  }
}
