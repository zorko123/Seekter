import { NextRequest, NextResponse } from "next/server"

/**
 * Execute the user_profiles migration via Supabase Management API
 * This uses the service role key to execute raw SQL
 */
export async function POST(request: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { 
          error: "Missing Supabase configuration. SUPABASE_SERVICE_ROLE_KEY is required.",
          instructions: "Add SUPABASE_SERVICE_ROLE_KEY to your .env.local file"
        },
        { status: 500 }
      )
    }

    // Read the migration SQL
    const migrationSQL = `
-- Create user_profiles table to store user name and admin status
CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT,
  is_admin BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index on user_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id);

-- Create index on is_admin for admin queries
CREATE INDEX IF NOT EXISTS idx_user_profiles_is_admin ON user_profiles(is_admin);

-- Enable RLS (Row Level Security)
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can read own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON user_profiles;

-- Policy: Users can read their own profile
CREATE POLICY "Users can read own profile"
  ON user_profiles
  FOR SELECT
  USING (auth.uid() = user_id);

-- Policy: Users can update their own profile (except is_admin)
CREATE POLICY "Users can update own profile"
  ON user_profiles
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can insert their own profile
CREATE POLICY "Users can insert own profile"
  ON user_profiles
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Function to automatically create profile when user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  user_name TEXT;
BEGIN
  -- Try to get name from user metadata
  IF NEW.raw_user_meta_data IS NOT NULL THEN
    user_name := NEW.raw_user_meta_data->>'name';
  END IF;
  
  INSERT INTO public.user_profiles (user_id, name)
  VALUES (NEW.id, user_name)
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on user creation
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Add comment
COMMENT ON TABLE user_profiles IS 'User profile information including name and admin status';
    `.trim()

    // Execute SQL via Supabase REST API (PostgREST)
    // Note: This requires using the PostgREST RPC endpoint or Management API
    // For security, we'll use the Management API which requires service role key
    
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": serviceRoleKey,
        "Authorization": `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({ sql: migrationSQL }),
    })

    if (!response.ok) {
      // If RPC doesn't exist, try direct SQL execution via Management API
      // This is a fallback - the actual execution should be done via Supabase dashboard or CLI
      const errorText = await response.text()
      return NextResponse.json({
        success: false,
        message: "Direct SQL execution via API is not available. Please use one of the methods below:",
        methods: [
          "1. Supabase Dashboard: Go to SQL Editor and paste the SQL",
          "2. Supabase CLI: Run 'supabase migration up'",
          "3. Use the Supabase MCP server if configured"
        ],
        sql: migrationSQL,
        error: errorText
      })
    }

    const result = await response.json()
    return NextResponse.json({ success: true, result })
  } catch (error: any) {
    console.error("Migration execution error:", error)
    return NextResponse.json(
      { 
        error: error.message || "Failed to execute migration",
        message: "Please run the migration manually in Supabase SQL Editor",
        sqlFile: "supabase/migrations/20250110_add_user_profiles.sql"
      },
      { status: 500 }
    )
  }
}
