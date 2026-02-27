import type { SupabaseClient } from "@supabase/supabase-js"

export interface LeadPageSignal {
  title?: string
  leadPotential?: number
  whyUrgent?: string
  target?: string
  serviceToSell?: string
  trending?: boolean
}

export interface LeadPageRow {
  id: string
  title: string
  paragraph: string | null
  slug: string
  lead_ids: string[]
  signal: LeadPageSignal | null
  is_expired: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export async function getLeadPageBySlug(slug: string, client: SupabaseClient) {
  const { data, error } = await client
    .from("lead_pages")
    .select("*")
    .eq("slug", slug.toLowerCase().trim())
    .single()
  if (error) return null
  return data as LeadPageRow
}

export async function getAdminLeadPages(client: SupabaseClient) {
  const { data, error } = await client
    .from("lead_pages")
    .select("*")
    .order("updated_at", { ascending: false })
  if (error) throw error
  return (data || []) as LeadPageRow[]
}

export async function getAdminLeadPageById(id: string, client: SupabaseClient) {
  const { data, error } = await client
    .from("lead_pages")
    .select("*")
    .eq("id", id)
    .single()
  if (error) return null
  return data as LeadPageRow
}

export async function createLeadPage(
  page: Omit<LeadPageRow, "id" | "created_at" | "updated_at"> & { updated_at?: string },
  client: SupabaseClient
) {
  const { data, error } = await client
    .from("lead_pages")
    .insert({
      ...page,
      slug: (page.slug || "").trim().toLowerCase().replace(/\s+/g, "-"),
      updated_at: new Date().toISOString(),
    })
    .select()
    .single()
  if (error) throw error
  return data as LeadPageRow
}

export async function updateLeadPage(
  id: string,
  updates: Partial<Omit<LeadPageRow, "id" | "created_at">>,
  client: SupabaseClient
) {
  const slug = updates.slug?.trim().toLowerCase().replace(/\s+/g, "-")
  const { data, error } = await client
    .from("lead_pages")
    .update({
      ...updates,
      ...(slug !== undefined && { slug }),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single()
  if (error) throw error
  return data as LeadPageRow
}

export async function deleteLeadPage(id: string, client: SupabaseClient) {
  const { error } = await client.from("lead_pages").delete().eq("id", id)
  if (error) throw error
}
