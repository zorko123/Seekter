import { NextRequest, NextResponse } from "next/server"
import { requireAuthServer, getErrorStatus } from "@/lib/auth/helpers"
import { createServerClient } from "@/lib/supabase/server"

/**
 * Migration endpoint to update outreach_events channel constraint
 * This replaces 'linkedin' with 'socials' in the check constraint
 */
export async function POST(request: NextRequest) {
  try {
    // Require authentication (only authenticated users can run migrations)
    await requireAuthServer()
    const supabase = await createServerClient()

    // Execute the migration SQL
    const migrationSQL = `
      -- Drop the existing constraint
      ALTER TABLE outreach_events 
      DROP CONSTRAINT IF EXISTS outreach_events_channel_check;

      -- Add the new constraint with 'socials' instead of 'linkedin'
      ALTER TABLE outreach_events 
      ADD CONSTRAINT outreach_events_channel_check 
      CHECK (channel IN ('email', 'phone', 'socials', 'other'));

      -- Update any existing records that have 'linkedin' to 'socials'
      UPDATE outreach_events 
      SET channel = 'socials' 
      WHERE channel = 'linkedin';
    `

    // Note: Supabase JS client doesn't support raw SQL execution
    // This would need to be run via Supabase dashboard or CLI
    // For now, we'll return instructions
    
    return NextResponse.json({
      success: false,
      message: "Raw SQL execution not available via JS client. Please run the migration in Supabase SQL Editor.",
      sql: migrationSQL,
      instructions: "Copy the SQL above and run it in your Supabase Dashboard > SQL Editor"
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to execute migration" },
      { status: getErrorStatus(error) }
    )
  }
}

