import { createAdminClient } from "@/lib/supabase/admin-server"

/**
 * Increment usage counters. Uses admin client so the update always succeeds
 * regardless of RLS (fixes trial/non-admin users not seeing counts).
 */
export async function incrementUsage(
  userId: string,
  type: "website_scan" | "website_leads" | "client_scan" | "client_leads" | "ai_insights",
  amount: number = 1
) {
  const admin = createAdminClient()

  const fieldMap = {
    website_scan: "website_scans_used",
    website_leads: "website_leads_used",
    client_scan: "client_scans_used",
    client_leads: "client_leads_used",
    ai_insights: "ai_insights_used",
  }

  const field = fieldMap[type]

  const { data: profile } = await admin
    .from("user_profiles")
    .select(field)
    .eq("user_id", userId)
    .single()

  if (!profile) {
    console.warn("[incrementUsage] No user_profiles row for user:", userId)
    return
  }

  const currentValue = ((profile as unknown) as Record<string, number>)[field] ?? 0
  const { error } = await admin
    .from("user_profiles")
    .update({ [field]: currentValue + amount })
    .eq("user_id", userId)

  if (error) {
    console.error("[incrementUsage] Failed to update usage:", field, userId, error)
  }
}
