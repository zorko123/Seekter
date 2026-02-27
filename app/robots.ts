import { MetadataRoute } from "next"

const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://seekter.com"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/backend/",
          "/leads",
          "/leads/",
          "/settings",
          "/saved-leads",
          "/find-clients",
          "/find-websites",
          "/lead-navigation",
          "/outreach-tracker",
          "/search-history",
          "/ai-insights",
          "/monetization-hub",
          "/notifications",
          "/help-center",
          "/check-subscription",
          "/auth/",
          "/reset-password",
          "/forgot-password",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
