# Trending Niches (SerpApi)

Lead Navigation shows **"This Week's Trending Niches"** from Google Trends. Data is cached in Supabase and refreshed weekly (or manually).

- **Categories:** Business & Finance, Jobs & Education, Technology ([full list](https://serpapi.com/google-trends-trending-now-categories)).
- **SerpApi plan:** 250 searches/month (free). Each refresh uses **3 API calls** (one per category).
- **Run weekly** → ~12 calls/month. Plenty of headroom.

---

## Next steps to see data now

### 1. Get a SerpApi key

1. Go to [https://serpapi.com/manage-api-key](https://serpapi.com/manage-api-key) (sign up if needed).
2. Copy your **API key**.

### 2. Add it to `.env.local`

Open `.env.local` and set:

```env
SERPAPI_API_KEY=your_actual_key_here
```

Keep (or set) the refresh secret so you can call the refresh endpoint:

```env
TRENDING_NICHES_REFRESH_SECRET=run-once
```

Save the file.

### 3. Restart the dev server

If the app is running, stop it and start again so it picks up the new env:

```bash
npm run dev
```

### 4. Run the refresh once

In a **new terminal** (or PowerShell), run:

```bash
curl -X POST http://localhost:3000/api/trending-niches/refresh -H "Authorization: Bearer run-once"
```

(Use the same value as `TRENDING_NICHES_REFRESH_SECRET`; here it's `run-once`.)

You should see something like:

```json
{"success":true,"count":9,"message":"Cached 9 trending niches (Business, Jobs & Education, Technology). ..."}
```

### 5. Open Lead Navigation

Go to **Lead Navigation** in the app. The **"This Week's Trending Niches"** card appears with trends; each card shows its real category (e.g. Jobs & Education, Technology). Each item links to Find Websites with that niche pre-filled. Search volumes are estimates from Google Trends (often rounded).

---

## Refreshing again (e.g. weekly)

Run the same command again (same secret):

```bash
curl -X POST http://localhost:3000/api/trending-niches/refresh -H "Authorization: Bearer run-once"
```

Or from **production**, call your deployed URL with the same header (and set `TRENDING_NICHES_REFRESH_SECRET` or `CRON_SECRET` in Vercel env):

```bash
curl -X POST https://your-app.vercel.app/api/trending-niches/refresh -H "Authorization: Bearer YOUR_SECRET"
```

You can schedule this (e.g. Vercel Cron or Supabase pg_cron) to run weekly.

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Section doesn’t show on Lead Navigation | Cache is empty. Run the refresh (step 4) after setting `SERPAPI_API_KEY`. |
| "Supabase still shows same items" | Table is updating (new IDs, updated_at). Same niche names are normal—Google returns same top trends for same query. Run weekly to see changes. |
| `401 Unauthorized` on refresh | Request must include the secret: `Authorization: Bearer run-once` (or your `TRENDING_NICHES_REFRESH_SECRET`). |
| `500` / "SERPAPI_API_KEY is not set" | Add `SERPAPI_API_KEY` to `.env.local` and restart the dev server. |
| `500` from SerpApi | Check [SerpApi status](https://serpapi.com/status/google_trends_trending_now). Ensure your key is valid and you have remaining searches. |
