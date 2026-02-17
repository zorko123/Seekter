import { NextRequest, NextResponse } from "next/server"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"
import { getUserProfile, updateUserProfile } from "@/lib/supabase/queries/user-profiles"

// GET - Fetch user profile
export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    
    let profile = await getUserProfile(userId, supabase)
    
    // If profile doesn't exist, create it
    if (!profile) {
      const { data: profileData, error: createError } = await supabase
        .from("user_profiles")
        .insert({
          user_id: userId,
          name: null,
        })
        .select()
        .single()
      
      if (createError) {
        console.error("Error creating profile:", createError)
        // Check if table doesn't exist
        if (createError.message?.includes("relation") && createError.message?.includes("does not exist")) {
          return NextResponse.json(
            { 
              error: "Database table 'user_profiles' does not exist. Please run the migration in Supabase SQL Editor.",
              migrationInstructions: "Go to Supabase Dashboard > SQL Editor and run the migration file: supabase/migrations/20250110_add_user_profiles.sql"
            },
            { status: 500 }
          )
        }
        return NextResponse.json(
          { error: "Failed to create profile: " + createError.message },
          { status: 500 }
        )
      }
      
      profile = {
        id: profileData.id,
        userId: profileData.user_id,
        name: profileData.name,
        isAdmin: profileData.is_admin || false,
        createdAt: profileData.created_at,
        updatedAt: profileData.updated_at,
      }
    }

    return NextResponse.json({ profile })
  } catch (error: any) {
    console.error("User profile fetch error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch user profile" },
      { status: getErrorStatus(error) }
    )
  }
}

// PATCH - Update user profile (name only, email change handled separately)
export async function PATCH(request: NextRequest) {
  try {
    const userId = await requireAuthServer()
    const supabase = await createServerClient()
    const body = await request.json()
    const { name } = body

    if (name !== undefined && name !== null && typeof name !== "string") {
      return NextResponse.json(
        { error: "Name must be a string or null" },
        { status: 400 }
      )
    }

    // Check if profile exists, create if not
    let profile = await getUserProfile(userId, supabase)
    if (!profile) {
      // Create profile if it doesn't exist
      const { data: profileData, error: createError } = await supabase
        .from("user_profiles")
        .insert({
          user_id: userId,
          name: name || null,
        })
        .select()
        .single()
      
      if (createError) {
        console.error("Error creating profile:", createError)
        // Check if table doesn't exist
        if (createError.message?.includes("relation") && createError.message?.includes("does not exist")) {
          return NextResponse.json(
            { 
              error: "Database table 'user_profiles' does not exist. Please run the migration in Supabase SQL Editor.",
              migrationInstructions: "Go to Supabase Dashboard > SQL Editor and run the migration file: supabase/migrations/20250110_add_user_profiles.sql"
            },
            { status: 500 }
          )
        }
        return NextResponse.json(
          { error: "Failed to create profile: " + createError.message },
          { status: 500 }
        )
      }
      
      profile = {
        id: profileData.id,
        userId: profileData.user_id,
        name: profileData.name,
        isAdmin: profileData.is_admin || false,
        createdAt: profileData.created_at,
        updatedAt: profileData.updated_at,
      }
      await supabase.auth.updateUser({ data: { name: profileData.name ?? null } })
    } else {
      // Update existing profile
      profile = await updateUserProfile(userId, { name }, supabase)
    }

    // Keep auth user_metadata in sync so Supabase email templates can use {{ .Data.name }}
    const { error: metaError } = await supabase.auth.updateUser({
      data: { name: name ?? null },
    })
    if (metaError) {
      console.warn("Could not sync name to auth user_metadata:", metaError.message)
    }

    return NextResponse.json({ profile })
  } catch (error: any) {
    console.error("User profile update error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update user profile" },
      { status: getErrorStatus(error) }
    )
  }
}
