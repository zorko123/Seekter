import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"

// DELETE - Delete an affiliate by ID
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = createAdminClient()

    // Delete the affiliate
    // Note: When an affiliate is deleted, their discount_code will no longer be tracked
    // Future payments with that discount code won't be attributed to any affiliate
    // Existing payments remain in the database but won't count toward commission calculations
    const { error } = await supabase
      .from("affiliates")
      .delete()
      .eq("id", id)

    if (error) {
      console.error("Error deleting affiliate:", error)
      return NextResponse.json({ error: "Failed to delete affiliate" }, { status: 500 })
    }

    return NextResponse.json({ success: true, message: "Affiliate deleted successfully" })
  } catch (error) {
    console.error("Error in affiliate DELETE:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
