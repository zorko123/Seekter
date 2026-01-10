# API Integration Guide

This guide explains how to set up real API integrations for website search, client search, and AI insights.

## Overview

Currently, the app uses mock data. To make it production-ready, you need to integrate with:

1. **Website Search APIs** - Find businesses with websites and detect their platform
2. **Client Search APIs** - Find businesses without websites (local businesses)
3. **AI Service** - Generate insights about leads and opportunities

---

## 1. Website Search APIs

### Option A: Google Custom Search API (Recommended)
- **Cost**: Free tier: 100 queries/day, then $5 per 1,000 queries
- **Pros**: Official Google API, reliable, good results
- **Cons**: Limited free tier, requires Google Cloud setup
- **Setup**:
  1. Go to [Google Cloud Console](https://console.cloud.google.com/)
  2. Create a project
  3. Enable "Custom Search API"
  4. Create API key
  5. Create a Custom Search Engine at [programmablesearchengine.google.com](https://programmablesearchengine.google.com/)

### Option B: SerpAPI
- **Cost**: Free tier: 100 searches/month, then $50/month for 5,000 searches
- **Pros**: Easy to use, handles Google search without setup
- **Cons**: More expensive at scale
- **Setup**: Sign up at [serpapi.com](https://serpapi.com/)

### Option C: ScraperAPI + Custom Scraping
- **Cost**: $29/month for 10,000 requests
- **Pros**: More control, can scrape any site
- **Cons**: Requires more development, may violate ToS
- **Setup**: Sign up at [scraperapi.com](https://www.scraperapi.com/)

### Implementation Strategy

For website search, we need to:
1. Search Google for businesses in a niche/location
2. Visit each website and detect the platform (Webflow, WordPress, etc.)
3. Extract contact information (email, phone)
4. Analyze quality signals (mobile-friendly, load speed, SEO)

**Platform Detection**: Use libraries like `wappalyzer` or check for platform-specific patterns in HTML.

---

## 2. Client Search APIs (Businesses Without Websites)

### Option A: Google Maps Places API (Recommended)
- **Cost**: Free tier: $200/month credit (covers ~40,000 requests)
- **Pros**: Most comprehensive, official Google API
- **Setup**:
  1. Enable "Places API" in Google Cloud Console
  2. Use API key
  3. Search by location + business type
  4. Check if business has website (if not, it's a lead!)

### Option B: Yelp Fusion API
- **Cost**: Free tier: 5,000 requests/day
- **Pros**: Good for local businesses, includes reviews
- **Cons**: Limited to Yelp listings
- **Setup**: Sign up at [yelp.com/developers](https://www.yelp.com/developers)

### Option C: Foursquare Places API
- **Cost**: Free tier: 100,000 requests/day
- **Pros**: Very generous free tier, good data
- **Cons**: Less known, smaller database
- **Setup**: Sign up at [developer.foursquare.com](https://developer.foursquare.com/)

### Implementation Strategy

For client search, we need to:
1. Search for businesses by type and location
2. Filter out businesses that have websites
3. Extract contact info (phone, address)
4. Get reviews/ratings if available
5. Calculate opportunity score

---

## 3. AI Insights APIs

### Option A: OpenAI (Recommended)
- **Cost**: ~$0.002 per 1K tokens (very cheap)
- **Model**: GPT-4 or GPT-3.5-turbo
- **Pros**: Best quality, easy to use
- **Setup**: Get API key from [platform.openai.com](https://platform.openai.com/)

### Option B: Anthropic Claude
- **Cost**: Similar to OpenAI
- **Pros**: Great quality, longer context
- **Setup**: Get API key from [console.anthropic.com](https://console.anthropic.com/)

### Option C: Google Gemini
- **Cost**: Free tier available
- **Pros**: Free tier, good quality
- **Setup**: Get API key from [makersuite.google.com](https://makersuite.google.com/)

### Implementation Strategy

For AI insights, we need to:
1. Take lead data (website, business info, quality signals)
2. Send to AI with a prompt asking for:
   - Summary of the opportunity
   - What to pitch
   - Urgency signals
   - Talking points
   - Opportunity score
3. Store the generated insight in the database

---

## Environment Variables

Add these to your `.env.local`:

```env
# Google Custom Search (for website search)
NEXT_PUBLIC_GOOGLE_SEARCH_API_KEY=your_key_here
NEXT_PUBLIC_GOOGLE_SEARCH_ENGINE_ID=your_engine_id_here

# Google Maps Places (for client search)
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_key_here

# OpenAI (for AI insights)
OPENAI_API_KEY=your_key_here

# Optional: SerpAPI (alternative to Google Custom Search)
SERPAPI_KEY=your_key_here
```

---

## Next Steps

1. **Choose your APIs** based on budget and needs
2. **Get API keys** from the providers
3. **Add environment variables** to `.env.local`
4. **Implement the integrations** (see implementation files)
5. **Test with real data**
6. **Add rate limiting** to avoid exceeding quotas
7. **Add error handling** for API failures

---

## Rate Limiting & Costs

- **Website Search**: ~$0.005 per search (Google Custom Search)
- **Client Search**: ~$0.005 per search (Google Maps)
- **AI Insights**: ~$0.01 per insight (OpenAI GPT-3.5)

**Estimated monthly cost for 1,000 searches + insights**: ~$15-20

---

## Implementation Files

- `lib/services/website-search.ts` - Website search service
- `lib/services/client-search.ts` - Client search service  
- `lib/services/ai-service.ts` - AI insights service
- `lib/services/platform-detector.ts` - Detect website platform

