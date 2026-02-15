import { BetaAnalyticsDataClient } from "@google-analytics/data"

/**
 * Initialize Google Analytics Data API client
 * Requires GOOGLE_APPLICATION_CREDENTIALS environment variable pointing to service account JSON
 * OR GOOGLE_ANALYTICS_PRIVATE_KEY and GOOGLE_ANALYTICS_CLIENT_EMAIL environment variables
 */
export function getAnalyticsClient() {
  // Check if we have service account credentials
  const privateKey = process.env.GOOGLE_ANALYTICS_PRIVATE_KEY?.replace(/\\n/g, "\n")
  const clientEmail = process.env.GOOGLE_ANALYTICS_CLIENT_EMAIL

  if (!privateKey || !clientEmail) {
    throw new Error(
      "Google Analytics credentials not configured. Please set GOOGLE_ANALYTICS_PRIVATE_KEY and GOOGLE_ANALYTICS_CLIENT_EMAIL environment variables."
    )
  }

  return new BetaAnalyticsDataClient({
    credentials: {
      client_email: clientEmail,
      private_key: privateKey,
    },
  })
}

/**
 * Get property ID from environment variable
 */
export function getPropertyId() {
  const propertyId = process.env.GOOGLE_ANALYTICS_PROPERTY_ID
  if (!propertyId) {
    throw new Error(
      "GOOGLE_ANALYTICS_PROPERTY_ID environment variable is not set"
    )
  }
  return propertyId
}
