import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin-server"

export async function GET(request: NextRequest) {
  try {
    const supabase = createAdminClient()

    // Get all payments (actual revenue and user_id for first-payment count)
    const { data: payments, error: paymentsError } = await supabase
      .from("payments")
      .select("user_id, amount_paid, payment_date, payment_status")
      .eq("payment_status", "completed")
      .order("payment_date", { ascending: true })

    if (paymentsError) {
      console.error("Error fetching payments:", paymentsError)
      return NextResponse.json({ error: "Failed to fetch payments" }, { status: 500 })
    }

    // Get all leads
    const { data: leads, error: leadsError } = await supabase
      .from("leads")
      .select("created_at")
      .order("created_at", { ascending: true })

    if (leadsError) {
      console.error("Error fetching leads:", leadsError)
      return NextResponse.json({ error: "Failed to fetch leads" }, { status: 500 })
    }

    // Initialize data for last 12 months
    const now = new Date()
    const monthlyRevenue: { name: string; total: number }[] = []
    const monthlySubscribers: { name: string; total: number }[] = []

    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

    // First payment date per user (earliest payment_date)
    const firstPaymentByUserId = new Map<string, Date>()
    payments?.forEach((p) => {
      const uid = p.user_id
      const d = new Date(p.payment_date)
      if (!uid) return
      const existing = firstPaymentByUserId.get(uid)
      if (!existing || d < existing) firstPaymentByUserId.set(uid, d)
    })

    // Build monthly revenue and new-subscriber count for last 12 months (same order as chart)
    for (let i = 11; i >= 0; i--) {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const nextMonthDate = new Date(now.getFullYear(), now.getMonth() - i + 1, 1)
      const monthName = monthNames[monthDate.getMonth()]

      let monthRevenue = 0
      payments?.forEach((payment) => {
        const paymentDate = new Date(payment.payment_date)
        if (paymentDate >= monthDate && paymentDate < nextMonthDate) {
          monthRevenue += parseFloat(payment.amount_paid.toString())
        }
      })

      let newSubscriberCount = 0
      firstPaymentByUserId.forEach((firstDate) => {
        if (firstDate >= monthDate && firstDate < nextMonthDate) newSubscriberCount++
      })

      monthlyRevenue.push({ name: monthName, total: monthRevenue })
      monthlySubscribers.push({ name: monthName, total: newSubscriberCount })
    }

    return NextResponse.json({
      monthlyRevenue,
      monthlySubscribers
    })
  } catch (error) {
    console.error("Error in monthly data:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
