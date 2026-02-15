# Trial Plan Setup (Dodo Payments)

This app uses the **Starter plan with a 7-day trial** in Dodo (one subscription from the start). No separate $0 trial product.

## Dodo dashboard

1. **Starter product**: Enable **7-day free trial** on your Starter (monthly/yearly) products so the first charge happens after 7 days.
2. **Discount code**: For “first cycle free” or similar, set **“Set discount for specific subscription payment cycles”** to **2** so the discount applies to the first two cycles (trial + first paid charge).
3. **No** `NEXT_PUBLIC_DODO_PRODUCT_STARTER_TRIAL` env var — remove it if present.

## Flows

- **Start trial**: User clicks "Start Free Trial" on Starter → checkout for **Starter** (monthly or yearly) with 7-day trial. Same subscription is used for trial and paid.
- **Upgrade now**: User on Starter trial clicks "Upgrade Now" → we call `subscriptions.update(subscription_id, { next_billing_date: now + 3 seconds })` so Dodo charges the existing subscription immediately; discount (cycle 2) applies. No new checkout.
- **After 7 days**: Dodo auto-charges the same subscription; no second checkout.

## Optional: cron for trial-ended users

To list users whose trial has ended (e.g. for reminder emails):

- **Route**: `GET /api/cron/auto-upgrade-trial`
- **Auth**: `Authorization: Bearer <CRON_SECRET>` (set `CRON_SECRET` in env)
- **Response**: `{ count, trial_ended_user_ids }`

Add to `vercel.json` crons if desired:

```json
{ "path": "/api/cron/auto-upgrade-trial", "schedule": "0 10 * * *" }
```

## Database

`user_profiles` uses `subscription_type: "starter"` (not `"trial"`) and `trial_end_date` when the user is on Starter trial. Settings shows **starter-trial** when `subscription.type === "starter"` and `subscription.isTrialActive`.
