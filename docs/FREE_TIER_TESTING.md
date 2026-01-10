# Free Tier Testing Guide

## Best Setup for Free Testing

### For Client Search (Businesses Without Websites)

**Recommended: Foursquare API**
- ✅ **Free Tier**: 10,000 requests/month
- ✅ You already have the API key
- ✅ Perfect for testing with your criteria:
  - Niche: fitness
  - City: London
  - Max Results: 2
  - Online Presence: Social media only

**Setup:**
1. Add to `.env.local`:
```env
FOURSQUARE_API_KEY=your_foursquare_api_key_here
```

2. The system will automatically use Foursquare for client searches if Google Maps isn't configured.

### For AI Insights (Free Tier)

**Recommended: Google Gemini**
- ✅ **Free Tier**: 15 requests/minute, 1,500 requests/day
- ✅ Best for testing AI insights without cost
- ✅ Good quality results

**Setup:**
1. Get API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Add to `.env.local`:
```env
GOOGLE_AI_API_KEY=your_google_ai_api_key_here
```

3. In Settings → AI Insights Preferences:
   - **Provider**: Select "Google Gemini"
   - **Model**: Select "Gemini 3 Flash" (fastest, free tier friendly)
   - **Auto Mode**: Off (to use Gemini specifically)

### Alternative AI Models (If You Have Credits)

**OpenAI GPT-4o**
- ⚠️ **Cost**: ~$0.01-0.02 per insight
- ✅ Best quality
- ✅ Good for production

**Anthropic Claude**
- ⚠️ **Cost**: Similar to OpenAI
- ✅ Great quality, longer context

## Testing Your Search

### Scenario: Find Fitness Businesses in London (Social Media Only)

1. **Go to "Find Clients" page** (not "Find Websites" - since "social media only" means no website)

2. **Enter your criteria:**
   - Niche: `fitness`
   - City: `London`
   - Max Results: `2`
   - Online Presence: `Social media only`

3. **Click Search**
   - System will use Foursquare API (free tier)
   - Returns businesses without websites

4. **Generate AI Insights:**
   - Click on a lead
   - Click "Generate AI Insight"
   - System will use Google Gemini (free tier)

## Free Tier Limits Summary

| Service | Free Tier | Your Usage |
|---------|-----------|------------|
| **Foursquare** | 10,000 requests/month | 2 searches = 2 requests ✅ |
| **Google Gemini** | 1,500 requests/day | 2 insights = 2 requests ✅ |
| **OpenAI** | $5 free credit (new accounts) | ~500 insights |
| **Anthropic** | No free tier | Pay per use |

## Recommended Testing Setup

**For Maximum Free Testing:**

```env
# Client Search (Free)
FOURSQUARE_API_KEY=your_key_here

# AI Insights (Free)
GOOGLE_AI_API_KEY=your_key_here

# Optional: Website Search (requires Google Custom Search API - paid)
# NEXT_PUBLIC_GOOGLE_SEARCH_API_KEY=your_key_here
# NEXT_PUBLIC_GOOGLE_SEARCH_ENGINE_ID=your_engine_id_here
```

**Settings Configuration:**
- **AI Provider**: Google Gemini
- **AI Model**: Gemini 3 Flash
- **Auto Mode**: Off

## Important Notes

1. **"Social Media Only" = Client Search**
   - This means businesses without proper websites
   - Use "Find Clients" page, not "Find Websites"

2. **Website Search Requires Paid API**
   - Google Custom Search API has limited free tier (100 searches/day)
   - For testing websites, you'd need to set up Google Custom Search

3. **Foursquare Free Tier**
   - 10,000 requests/month
   - Resets monthly
   - Perfect for testing and small-scale use

4. **Google Gemini Free Tier**
   - 15 requests/minute
   - 1,500 requests/day
   - More than enough for testing

## Cost Comparison

**Free Setup (Recommended for Testing):**
- Foursquare: $0 (10k/month free)
- Google Gemini: $0 (1.5k/day free)
- **Total: $0/month** ✅

**Paid Setup (Production):**
- Google Maps: $0-200/month (depending on usage)
- OpenAI GPT-4o: ~$0.01-0.02 per insight
- **Total: ~$10-50/month** (for moderate usage)

## Next Steps

1. Add `FOURSQUARE_API_KEY` to `.env.local`
2. Add `GOOGLE_AI_API_KEY` to `.env.local`
3. Restart your dev server
4. Go to Settings → AI Insights Preferences
5. Select "Google Gemini" as provider
6. Select "Gemini 3 Flash" as model
7. Test your search on "Find Clients" page!

