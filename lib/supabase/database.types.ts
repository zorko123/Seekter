export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      leads: {
        Row: {
          id: string
          user_id: string | null
          source: "website" | "no-website"
          business_name: string
          phone: string | null
          email: string | null
          location: string
          category: string
          notes: string
          tags: string[]
          status: "new" | "contacted" | "replied" | "closed" | "lost" | null
          website_url: string | null
          platform: string | null
          quality_signals: Json | null
          address: string | null
          reviews_count: number | null
          rating: number | null
          opportunity_score: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          source: "website" | "no-website"
          business_name: string
          phone?: string | null
          email?: string | null
          location: string
          category: string
          notes?: string
          tags?: string[]
          status?: "new" | "contacted" | "replied" | "closed" | "lost" | null
          website_url?: string | null
          platform?: string | null
          quality_signals?: Json | null
          address?: string | null
          reviews_count?: number | null
          rating?: number | null
          opportunity_score?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          source?: "website" | "no-website"
          business_name?: string
          phone?: string | null
          email?: string | null
          location?: string
          category?: string
          notes?: string
          tags?: string[]
          status?: "new" | "contacted" | "replied" | "closed" | "lost" | null
          website_url?: string | null
          platform?: string | null
          quality_signals?: Json | null
          address?: string | null
          reviews_count?: number | null
          rating?: number | null
          opportunity_score?: number | null
          created_at?: string
          updated_at?: string
        }
      }
      search_runs: {
        Row: {
          id: string
          user_id: string | null
          source: "website" | "no-website"
          criteria: Json
          timestamp: string
          results_count: number
          lead_ids: string[]
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          source: "website" | "no-website"
          criteria: Json
          timestamp?: string
          results_count?: number
          lead_ids?: string[]
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          source?: "website" | "no-website"
          criteria?: Json
          timestamp?: string
          results_count?: number
          lead_ids?: string[]
          created_at?: string
        }
      }
      outreach_events: {
        Row: {
          id: string
          user_id: string | null
          lead_id: string
          channel: "email" | "phone" | "socials" | "other"
          contacted_at: string
          next_follow_up: string | null
          outcome: "no-response" | "interested" | "not-interested" | "scheduled" | "closed" | null
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          lead_id: string
          channel: "email" | "phone" | "socials" | "other"
          contacted_at?: string
          next_follow_up?: string | null
          outcome?: "no-response" | "interested" | "not-interested" | "scheduled" | "closed" | null
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          lead_id?: string
          channel?: "email" | "phone" | "socials" | "other"
          contacted_at?: string
          next_follow_up?: string | null
          outcome?: "no-response" | "interested" | "not-interested" | "scheduled" | "closed" | null
          notes?: string | null
          created_at?: string
        }
      }
      ai_insights: {
        Row: {
          id: string
          user_id: string | null
          lead_id: string
          source: "website" | "no-website"
          summary: string
          what_to_pitch: string
          urgency_signals: string[]
          talking_points: string[]
          opportunity_score: number
          generated_at: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          lead_id: string
          source: "website" | "no-website"
          summary: string
          what_to_pitch: string
          urgency_signals?: string[]
          talking_points?: string[]
          opportunity_score: number
          generated_at?: string
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          lead_id?: string
          source?: "website" | "no-website"
          summary?: string
          what_to_pitch?: string
          urgency_signals?: string[]
          talking_points?: string[]
          opportunity_score?: number
          generated_at?: string
          created_at?: string
        }
      }
      saved_searches: {
        Row: {
          id: string
          user_id: string | null
          name: string
          source: "website" | "no-website"
          criteria: Json
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          name: string
          source: "website" | "no-website"
          criteria: Json
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          name?: string
          source?: "website" | "no-website"
          criteria?: Json
          created_at?: string
        }
      }
      user_settings: {
        Row: {
          id: string
          user_id: string
          default_max_results: number
          default_platform: string | null
          ai_tone: string
          ai_focus_area: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          default_max_results?: number
          default_platform?: string | null
          ai_tone?: string
          ai_focus_area?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          default_max_results?: number
          default_platform?: string | null
          ai_tone?: string
          ai_focus_area?: string
          created_at?: string
          updated_at?: string
        }
      }
    }
  }
}

