/**
 * Discount code validation and utilities for Dodo Payments
 * Uses the new /discounts/code/{code} endpoint
 */

export interface DiscountValidationResult {
  valid: boolean
  discountId: string | null
  discount?: {
    discount_id: string
    code: string
    type: "percentage" | "flat" | "flat_per_unit"
    amount: number // basis points for percentage, cents for flat
    expires_at: string | null
    usage_limit: number | null
    times_used: number
  }
  error?: "not_found" | "expired" | "limit_exceeded" | "unknown"
}

/**
 * Validate and retrieve discount code information using the new Dodo Payments endpoint
 * @param code The discount code (e.g., 'SAVE20')
 * @returns Validation result with discount_id and discount details
 */
export async function validateDiscountCode(code: string): Promise<DiscountValidationResult> {
  try {
    const isTestMode = process.env.DODO_PAYMENTS_ENVIRONMENT === "test_mode" // use test_mode in .env.local for local dev
    const apiBaseUrl = isTestMode 
      ? "https://test.dodopayments.com" 
      : "https://live.dodopayments.com"

    const response = await fetch(
      `${apiBaseUrl}/discounts/code/${encodeURIComponent(code)}`,
      {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${process.env.DODO_PAYMENTS_API_KEY}`,
          "Content-Type": "application/json",
        },
      }
    )

    if (response.status === 404) {
      return {
        valid: false,
        discountId: null,
        error: "not_found",
      }
    }

    if (response.status === 422) {
      // 422 can mean expired or usage limit exceeded
      // We'll check the response body to determine which
      try {
        const errorData = await response.json()
        const errorMessage = errorData.message || errorData.error || ""
        
        if (errorMessage.toLowerCase().includes("expired")) {
          return {
            valid: false,
            discountId: null,
            error: "expired",
          }
        } else if (errorMessage.toLowerCase().includes("limit") || errorMessage.toLowerCase().includes("usage")) {
          return {
            valid: false,
            discountId: null,
            error: "limit_exceeded",
          }
        }
      } catch {
        // If we can't parse the error, default to expired
      }
      
      return {
        valid: false,
        discountId: null,
        error: "expired",
      }
    }

    if (!response.ok) {
      return {
        valid: false,
        discountId: null,
        error: "unknown",
      }
    }

    const discountData = await response.json()
    
    return {
      valid: true,
      discountId: discountData.discount_id,
      discount: {
        discount_id: discountData.discount_id,
        code: discountData.code,
        type: discountData.type,
        amount: discountData.amount,
        expires_at: discountData.expires_at,
        usage_limit: discountData.usage_limit,
        times_used: discountData.times_used,
      },
    }
  } catch (error) {
    console.error("Error validating discount code:", error)
    return {
      valid: false,
      discountId: null,
      error: "unknown",
    }
  }
}
