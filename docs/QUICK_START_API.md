# Quick Start: Setting Up Real API Integrations

## Overview

The app is now ready to use real APIs! Currently it uses mock data, but you can enable real searches by adding API keys.

## Step 1: Add Environment Variables

Create or update `.env.local` in your project root:

```env
# Google Custom Search API (for website search)
NEXT_PUBLIC_GOOGLE_SEARCH_API_KEY=your_key_here
NEXT_PUBLIC_GOOGLE_SEARCH_ENGINE_ID=your_engine_id_here

# Client Search APIs (choose one or both - Foursquare is used as fallback)
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_key_here
FOURSQUARE_API_KEY=your_foursquare_api_key_here

# AI Insights APIs (choose one - Google Gemini recommended for free tier)
OPENAI_API_KEY=your_key_here
ANTHROPIC_API_KEY=your_key_here
GOOGLE_AI_API_KEY=your_key_here
```

## Step 2: Get API Keys

### Google Custom Search API
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select existing)
3. Enable "Custom Search API"
4. Go to "Credentials" → Create API Key
5. Go to [Programmable Search Engine](https://programmablesearchengine.google.com/)
6. Create a new search engine
7. Copy the Search Engine ID

### Google Maps Places API (Optional)
1. In Google Cloud Console, enable "Places API"
2. Use the same API key (or create a new one)
3. Make sure to restrict the key to only the APIs you need

### Foursquare Places API (Alternative/Backup - Recommended for Free Testing)
1. Go to [Foursquare Developer Console](https://developer.foursquare.com/)
2. Sign up or log in
3. Create a new project
4. Generate an API key
5. Copy the API key to `.env.local` as `FOURSQUARE_API_KEY`

**Note:** The system will use Foursquare automatically if Google Maps isn't configured or fails. Foursquare has a free tier (10,000 requests/month) - perfect for testing!

### Google Gemini API (Free Tier for AI Insights)
1. Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Sign in with your Google account
3. Click "Create API Key"
4. Copy the API key to `.env.local` as `GOOGLE_AI_API_KEY`

**Note:** Google Gemini has a generous free tier (1,500 requests/day) - great for testing AI insights without cost!

### OpenAI API
1. Go to [OpenAI Platform](https://platform.openai.com/api-keys)
2. Sign up or log in
3. Create a new API key
4. Add credits to your account

## Step 3: Restart Your Dev Server

After adding the environment variables, restart your Next.js dev server:

```bash
npm run dev
```

## Step 4: Test It!

1. Go to "Find Websites" page
2. Enter a search (e.g., "restaurants in New York")
3. Click "Search"
4. You should see real results!

## How It Works

- **If API keys are present**: The app uses real APIs
- **If API keys are missing**: The app falls back to mock data (current behavior)

This means you can develop and test without API keys, then enable real APIs when ready!

## Cost Estimates

### Free Tier (Recommended for Testing)
- **Foursquare**: 10,000 requests/month (FREE)
- **Google Gemini**: 1,500 requests/day (FREE)
- **Total**: $0/month ✅

### Paid Tier (Production)
- **Google Custom Search**: $5 per 1,000 searches (after free tier)
- **Google Maps**: $200/month free credit (covers ~40,000 requests)
- **OpenAI**: ~$0.01 per insight (very cheap)

**Total for 1,000 searches + insights**: ~$15-20/month

**See `docs/FREE_TIER_TESTING.md` for detailed free tier setup guide.**

## Troubleshooting

### "API key not found" errors
- Make sure `.env.local` is in the project root
- Restart your dev server after adding keys
- Check that variable names match exactly

### Rate limiting errors
- Google APIs have rate limits
- Add delays between requests if needed
- Consider implementing request queuing

### CORS errors
- Some APIs need to be called from server-side only
- The current implementation already does this correctly

## Next Steps

See `docs/API_INTEGRATION_GUIDE.md` for:
- Alternative API providers
- Advanced configuration
- Rate limiting strategies
- Error handling improvements

