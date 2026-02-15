import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin-server"

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    
    const { data, error } = await supabase
      .from("system_status")
      .select("status, message, updated_at")
      .order("updated_at", { ascending: false })
      .limit(1)
      .single()

    if (error) {
      console.error("Error fetching system status:", error)
      // Return default status if table doesn't exist or error
      return NextResponse.json({
        status: "operational",
        message: "All systems operational",
        updated_at: new Date().toISOString()
      })
    }

    return NextResponse.json({
      status: data?.status || "operational",
      message: data?.message || "All systems operational",
      updated_at: data?.updated_at || new Date().toISOString()
    })
  } catch (error: any) {
    console.error("Error in system status API:", error)
    return NextResponse.json({
      status: "operational",
      message: "All systems operational",
      updated_at: new Date().toISOString()
    })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Check if user is admin
    const { data: profile } = await supabase
      .from("user_profiles")
      .select("is_admin")
      .eq("user_id", user.id)
      .single()

    if (!profile?.is_admin) {
      return NextResponse.json(
        { error: "Forbidden - Admin access required" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { status, message } = body

    if (!status || !message) {
      return NextResponse.json(
        { error: "Status and message are required" },
        { status: 400 }
      )
    }

    if (!["operational", "degraded", "down"].includes(status)) {
      return NextResponse.json(
        { error: "Invalid status. Must be 'operational', 'degraded', or 'down'" },
        { status: 400 }
      )
    }

    // Get existing status to update
    const { data: existing } = await supabase
      .from("system_status")
      .select("id")
      .limit(1)
      .single()

    let data, error
    if (existing?.id) {
      // Update existing
      const result = await supabase
        .from("system_status")
        .update({
          status,
          message,
          updated_at: new Date().toISOString(),
          updated_by: user.id
        })
        .eq("id", existing.id)
        .select()
        .single()
      data = result.data
      error = result.error
    } else {
      // Insert new
      const result = await supabase
        .from("system_status")
        .insert({
          status,
          message,
          updated_at: new Date().toISOString(),
          updated_by: user.id
        })
        .select()
        .single()
      data = result.data
      error = result.error
    }

    if (error) {
      console.error("Error updating system status:", error)
      return NextResponse.json(
        { error: "Failed to update system status" },
        { status: 500 }
      )
    }

    // Notify all users via system notification (visible in app navbar and /notifications)
    try {
      const adminSupabase = createAdminClient()
      const title =
        status === "operational"
          ? "System status: All systems operational"
          : status === "degraded"
            ? "System status: Degraded performance"
            : "System status: Service disruption"
      await adminSupabase.from("notifications").insert({
        type: "system",
        title,
        description: message,
        read: false,
        ticket_id: null,
      })
    } catch (notifErr) {
      console.error("Error creating system status notification:", notifErr)
      // Non-fatal: status was still updated
    }

    return NextResponse.json({
      success: true,
      status: data.status,
      message: data.message,
      updated_at: data.updated_at
    })
  } catch (error: any) {
    console.error("Error in system status update API:", error)
    return NextResponse.json(
      { error: error.message || "Failed to update system status" },
      { status: 500 }
    )
  }
}
