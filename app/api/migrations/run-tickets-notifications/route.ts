import { NextRequest, NextResponse } from "next/server"
import { readFileSync } from "fs"
import { join } from "path"

/**
 * API endpoint to get the migration SQL for tickets and notifications
 * The actual execution should be done in Supabase SQL Editor
 */
export async function GET() {
  try {
    // Read the migration file
    const migrationPath = join(process.cwd(), "supabase", "migrations", "20250111_add_tickets_and_notifications.sql")
    const migrationSQL = readFileSync(migrationPath, "utf-8")

    return NextResponse.json({
      success: true,
      message: "Migration SQL retrieved. Please run this in Supabase SQL Editor.",
      sql: migrationSQL,
      instructions: [
        "1. Go to your Supabase Dashboard (https://supabase.com/dashboard/project/gyxrimynoaffemanewdj)",
        "2. Navigate to SQL Editor",
        "3. Copy the SQL below and paste it into the editor",
        "4. Click 'Run' to execute the migration"
      ]
    })
  } catch (error: any) {
    console.error("Error reading migration file:", error)
    return NextResponse.json(
      { 
        error: "Failed to read migration file",
        message: "Please run the migration manually from: supabase/migrations/20250111_add_tickets_and_notifications.sql"
      },
      { status: 500 }
    )
  }
}
