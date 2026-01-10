import { createBrowserClient } from "@supabase/ssr"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://gyxrimynoaffemanewdj.supabase.co"
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5eHJpbXlub2FmZmVtYW5ld2RqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcwNDM3NjIsImV4cCI6MjA4MjYxOTc2Mn0.Zcz6-UaCoPNaogm2Abw4ZMb0iMyiU4i9jSPYiV1HX5k"

export const supabase = createBrowserClient(supabaseUrl, supabaseAnonKey)

