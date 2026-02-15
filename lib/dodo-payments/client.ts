import DodoPayments from "dodopayments"

/** Production defaults to live_mode. Set DODO_PAYMENTS_ENVIRONMENT=test_mode locally for test keys. */
const env = (process.env.DODO_PAYMENTS_ENVIRONMENT as "test_mode" | "live_mode") || "live_mode"

export const dodoPayments = new DodoPayments({
  bearerToken: process.env.DODO_PAYMENTS_API_KEY || "",
  environment: env,
})

export function isDodoTestMode(): boolean {
  return process.env.DODO_PAYMENTS_ENVIRONMENT === "test_mode"
}
