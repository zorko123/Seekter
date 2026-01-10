# Production Setup Guide

## Quick Start: Enable Real APIs

To use **real data** instead of mock data, you need to add your API keys to `.env.local`.

### Step 1: Create `.env.local` File

Create a file named `.env.local` in your project root (same level as `package.json`):

```env
# Client Search - Foursquare API (FREE TIER: 10,000 requests/month)
FOURSQUARE_API_KEY=your_foursquare_api_key_here

# AI Insights - Choose one or more:
OPENAI_API_KEY=your_openai_key_here
ANTHROPIC_API_KEY=your_anthropic_key_here
GOOGLE_AI_API_KEY=your_google_ai_key_here

# Optional: Website Search (requires Google Custom Search API)
# NEXT_PUBLIC_GOOGLE_SEARCH_API_KEY=your_key_here
# NEXT_PUBLIC_GOOGLE_SEARCH_ENGINE_ID=your_engine_id_here

# Optional: Google Maps (alternative to Foursquare)
# NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_key_here
```

### Step 2: Get Your API Keys

#### Foursquare API Key (Recommended - Free Tier)
1. Go to [Foursquare Developer Console](https://developer.foursquare.com/)
2. Sign up or log in
3. Create a new project
4. Generate an API key
5. Copy it to `.env.local` as `FOURSQUARE_API_KEY`

**Free Tier**: 10,000 requests/month

#### Google Gemini API Key (Recommended for AI - Free Tier)
1. Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Sign in with your Google account
3. Click "Create API Key"
4. Copy it to `.env.local` as `GOOGLE_AI_API_KEY`

**Free Tier**: 1,500 requests/day

#### OpenAI API Key (Optional)
1. Go to [OpenAI Platform](https://platform.openai.com/api-keys)
2. Sign up or log in
3. Create a new API key
4. Add credits to your account
5. Copy it to `.env.local` as `OPENAI_API_KEY`

**Cost**: ~$0.01-0.02 per insight

#### Anthropic Claude API Key (Optional)
1. Go to [Anthropic Console](https://console.anthropic.com/)
2. Sign up or log in
3. Create an API key
4. Copy it to `.env.local` as `ANTHROPIC_API_KEY`

**Cost**: Similar to OpenAI

### Step 3: Restart Your Dev Server

After adding API keys, **restart your Next.js dev server**:

```bash
# Stop the current server (Ctrl+C)
# Then restart:
npm run dev
```

### Step 4: Configure AI Settings

1. Go to **Settings** → **AI Insights Preferences**
2. Select your preferred provider:
   - **Google Gemini** (free tier recommended)
   - **OpenAI** (best quality)
   - **Anthropic Claude** (great quality)
3. Select your model
4. Click **Save Preferences**

## How It Works

### Automatic API Selection

The app automatically chooses which API to use:

**Client Search:**
1. ✅ **Foursquare** (if `FOURSQUARE_API_KEY` is set) - **Uses this first**
2. ✅ **Google Maps** (if `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is set)
3. ❌ **Mock Data** (if no API keys are set)

**AI Insights:**
1. Uses the provider you selected in Settings
2. Falls back to mock if API key is missing or invalid

### Real Data vs Mock Data

**With API Keys (Real Data):**
- ✅ Real businesses from Foursquare/Google Maps
- ✅ Actual addresses, phone numbers, ratings
- ✅ Real online presence detection
- ✅ Production-ready results

**Without API Keys (Mock Data):**
- ⚠️ Fake data for testing only
- ⚠️ Not suitable for production

## Testing Real APIs

### Test Client Search

1. Go to **Find Clients** page
2. Enter:
   - Niche: `fitness`
   - City: `London`
   - Max Results: `2`
   - Online Presence: `Any` (or your preference)
3. Click **Search**
4. You should see **real businesses** from Foursquare!

### Test AI Insights

1. Click on a lead from your search
2. Click **Generate AI Insight**
3. You should get a **real AI-generated insight**!

## Production Checklist

- [ ] Add `FOURSQUARE_API_KEY` to `.env.local`
- [ ] Add at least one AI API key (`GOOGLE_AI_API_KEY`, `OPENAI_API_KEY`, or `ANTHROPIC_API_KEY`)
- [ ] Restart dev server
- [ ] Configure AI preferences in Settings
- [ ] Test a search to verify real data
- [ ] Test AI insight generation
- [ ] Monitor API usage in provider dashboards

## Environment Variables Reference

| Variable | Required | Purpose | Free Tier |
|----------|----------|---------|-----------|
| `FOURSQUARE_API_KEY` | ✅ Yes | Client search | 10k/month |
| `GOOGLE_AI_API_KEY` | Recommended | AI insights | 1.5k/day |
| `OPENAI_API_KEY` | Optional | AI insights | $5 credit |
| `ANTHROPIC_API_KEY` | Optional | AI insights | Pay per use |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Optional | Client search (alt) | $200 credit |
| `NEXT_PUBLIC_GOOGLE_SEARCH_API_KEY` | Optional | Website search | 100/day |

## Troubleshooting

### "Still seeing mock data"
- ✅ Check `.env.local` exists in project root
- ✅ Verify API keys are correct (no extra spaces)
- ✅ Restart dev server after adding keys
- ✅ Check browser console for API errors

### "API errors"
- ✅ Verify API key is valid
- ✅ Check API key has proper permissions
- ✅ Check free tier limits haven't been exceeded
- ✅ Verify API key format (no quotes needed)

### "No results found"
- ✅ Try a different city (some cities have fewer businesses)
- ✅ Try a broader niche (e.g., "restaurant" instead of "vegan restaurant")
- ✅ Check API response in server logs

## Next Steps

Once you have real APIs working:
1. Test with various search criteria
2. Generate AI insights for different leads
3. Monitor API usage in provider dashboards
4. Set up billing if needed for production scale

Your app is now **production-ready** with real data! 🚀

