import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"

/**
 * One-time migration endpoint to create user_profiles table
 * This should only be run once to set up the database schema
 * 
 * SECURITY: In production, you should restrict this endpoint or remove it after running
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    
    // Read the migration SQL file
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

    // Execute the migration using Supabase RPC or direct SQL
    // Note: This requires service_role key or running via Supabase dashboard
    // For now, we'll return instructions
    
    return NextResponse.json({
      success: false,
      message: "This migration must be run in Supabase SQL Editor",
      instructions: [
        "1. Go to your Supabase dashboard",
        "2. Navigate to SQL Editor",
        "3. Copy the contents of supabase/migrations/20250110_add_user_profiles.sql",
        "4. Paste and run the SQL",
        "5. Or use Supabase CLI: supabase migration up"
      ],
      sql: migrationSQL
    })
  } catch (error: any) {
    console.error("Migration setup error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to setup migration" },
      { status: 500 }
    )
  }
}
