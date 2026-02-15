import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"

// PATCH - Mark commissions as paid for an affiliate
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()
    const { amount } = body // Optional: specific amount to mark as paid (defaults to all unpaid)

    const supabase = createAdminClient()

    // Get current affiliate data
    const { data: affiliate, error: fetchError } = await supabase
      .from("affiliates")
      .select("*")
      .eq("id", id)
      .single()

    if (fetchError || !affiliate) {
      console.error("Error fetching affiliate:", fetchError)
      return NextResponse.json({ error: "Affiliate not found" }, { status: 404 })
    }

    // Get all payments to calculate unpaid commissions
    // IMPORTANT: Commission is calculated on ALL payments, regardless of current subscription status
    const { data: payments } = await supabase
      .from("payments")
      .select("amount_paid, payment_date, user_id")
      .eq("discount_code", affiliate.discount_code)
      .eq("payment_status", "completed")
      .order("payment_date", { ascending: true })

    // Calculate unpaid commissions (commissions since last_paid_at)
    // Use ALL payments - commission is based on payment, not current subscription status
    const lastPaidAt = affiliate.last_paid_at ? new Date(affiliate.last_paid_at) : null
    const sortedPayments = [...(payments || [])].sort(
      (a, b) => new Date(a.payment_date).getTime() - new Date(b.payment_date).getTime()
    )

    // Helper function to calculate commission (same as in route.ts)
    const calculateCommission = (amount: number, index: number) => {
      const tier1Rate = parseFloat(affiliate.commission_rate_tier1.toString())
      const tier2Rate = affiliate.commission_rate_tier2 ? parseFloat(affiliate.commission_rate_tier2.toString()) : null
      const threshold = affiliate.tier1_threshold || 100

      if (!tier2Rate) {
        return amount * (tier1Rate / 100)
      }

      const tierNumber = Math.floor(index / threshold) + 1
      const commissionRate = tier1Rate + (tierNumber - 1) * tier2Rate
      return amount * (commissionRate / 100)
    }

    let unpaidCommissions = 0
    sortedPayments.forEach((payment, index) => {
      const paymentDate = new Date(payment.payment_date)
      if (!lastPaidAt || paymentDate > lastPaidAt) {
        const commission = calculateCommission(parseFloat(payment.amount_paid.toString()), index)
        unpaidCommissions += commission
      }
    })

    const currentTotalCommissionsPaid = parseFloat((affiliate.total_commissions_paid || 0).toString())
    const amountToMarkAsPaid = amount || unpaidCommissions // Use provided amount or all unpaid

    // Update affiliate with new payment info
    const updateData: any = {
      last_paid_at: new Date().toISOString(),
      total_commissions_paid: currentTotalCommissionsPaid + amountToMarkAsPaid,
    }

    const { error: updateError } = await supabase
      .from("affiliates")
      .update(updateData)
      .eq("id", id)

    if (updateError) {
      console.error("Error updating affiliate:", updateError)
      return NextResponse.json({ error: "Failed to mark commissions as paid" }, { status: 500 })
    }

    return NextResponse.json({ 
      success: true, 
      message: "Commissions marked as paid",
      lastPaidAt: updateData.last_paid_at,
      totalCommissionsPaid: updateData.total_commissions_paid || currentTotalCommissionsPaid
    })
  } catch (error) {
    console.error("Error in mark-paid PATCH:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
