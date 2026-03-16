"use client"

import { useEffect } from "react"
import { useSearchParams } from "next/navigation"

const STORAGE_KEY = "affiliate_discount_code"

/**
 * On homepage: read ?discount=, ?code=, or ?affiliate=slug.
 * Store discount code in sessionStorage so /pricing (and checkout) can use it.
 * For ?affiliate=slug we resolve the slug to a discount code via API.
 */
export function HomepageDiscountHandler() {
  const searchParams = useSearchParams()

  useEffect(() => {
    if (typeof window === "undefined") return

    const discount = searchParams.get("discount") ?? searchParams.get("code")
    const affiliateSlug = searchParams.get("affiliate")

    if (discount && discount.trim()) {
      sessionStorage.setItem(STORAGE_KEY, discount.trim())
      return
    }

    if (affiliateSlug && affiliateSlug.trim()) {
      fetch(`/api/affiliate/code-by-slug?slug=${encodeURIComponent(affiliateSlug.trim())}`)
        .then((res) => res.ok ? res.json() : null)
        .then((data: { discountCode?: string } | null) => {
          if (data?.discountCode) {
            sessionStorage.setItem(STORAGE_KEY, data.discountCode)
          }
        })
        .catch(() => {})
      return
    }
  }, [searchParams])

  return null
}
