import { NextRequest, NextResponse } from "next/server"
import { validateDiscountCode } from "@/lib/dodo-payments/discounts"

/**
 * GET /api/discount/validate?code=XXX
 * Returns whether the discount code is valid and its type/amount so the frontend
 * can show "From $X/mo with code CODE" (e.g. for affiliate referrals).
 */
export async function GET(request: NextRequest) {
  try {
    const code = request.nextUrl.searchParams.get("code")
    if (!code || !code.trim()) {
      return NextResponse.json(
        { valid: false, error: "missing_code" },
        { status: 400 }
      )
    }

    const result = await validateDiscountCode(code.trim())
    if (!result.valid) {
      return NextResponse.json({
        valid: false,
        error: result.error ?? "unknown",
      })
    }

    return NextResponse.json({
      valid: true,
      discount: result.discount
        ? {
            type: result.discount.type,
            amount: result.discount.amount,
          }
        : undefined,
    })
  } catch (error) {
    console.error("Error validating discount code:", error)
    return NextResponse.json(
      { valid: false, error: "unknown" },
      { status: 500 }
    )
  }
}
