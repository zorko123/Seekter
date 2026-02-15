import { NextRequest, NextResponse } from "next/server"
import { getUserSettings, updateUserSettings } from "@/lib/supabase/queries/settings"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import { getAllowedAiModelsForPlan, getDefaultAiModelForPlan } from "@/lib/subscription/ai-model-limits"
import type { AIModel } from "@/lib/seekter/types"

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const settings = await getUserSettings(userId, supabase)
    return NextResponse.json({ settings })
  } catch (error: any) {
    console.error("Settings fetch error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch settings" },
      { status: getErrorStatus(error) }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const updates = body as Partial<{
      defaultMaxResults: number
      defaultPlatform: string | null
      aiTone: string
      aiFocusArea: string
      aiModel?: string
      aiProvider?: string
      aiAutoMode?: boolean
    }>

    if (updates.aiModel !== undefined) {
      const { data: profile } = await supabase
        .from("user_profiles")
        .select("subscription_type, is_admin")
        .eq("user_id", userId)
        .single()
      const plan = profile?.subscription_type ?? null
      const isAdmin = profile?.is_admin ?? false
      const allowed = getAllowedAiModelsForPlan(plan, isAdmin)
      if (!allowed.includes(updates.aiModel as AIModel)) {
        updates.aiModel = getDefaultAiModelForPlan(plan, isAdmin)
      }
    }

    const updatedSettings = await updateUserSettings(userId, updates, supabase)
    return NextResponse.json({ settings: updatedSettings })
  } catch (error: any) {
    console.error("Settings update error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update settings" },
      { status: getErrorStatus(error) }
    )
  }
}

