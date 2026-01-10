# AI Model Selection Flow Explanation

## How It Works - Step by Step

### 1. **User Selects Settings in UI** (Settings Page)
- User goes to `/settings` page
- In "AI Insights Preferences" card, user selects:
  - **Tone**: Professional, Friendly, Casual, or Formal
  - **Focus Area**: All Areas, Design, Performance, SEO, etc.
  - **Auto Mode**: Toggle on/off
  - **AI Provider**: OpenAI, Anthropic, or Google
  - **AI Model**: Specific model (e.g., GPT-5.2, Claude Opus 4.5, Gemini 3 Flash)

### 2. **Settings Saved to Database**
- When user clicks "Save Preferences", settings are saved to Supabase `user_settings` table:
  - `ai_tone` → "professional"
  - `ai_focus_area` → "seo"
  - `ai_model` → "gpt-5.2-chat-latest"
  - `ai_provider` → "openai"
  - `ai_auto_mode` → false

### 3. **User Generates AI Insight**
- User clicks "Generate Insight" on a lead
- Frontend calls: `POST /api/ai-insights/generate` with `{ leadId: "..." }`

### 4. **API Route Processes Request** (`app/api/ai-insights/generate/route.ts`)
```typescript
// Step 1: Get user's settings from database
const settings = await getUserSettings(userId)

// Step 2: Determine which API key to use based on provider
switch (settings.aiProvider) {
  case "anthropic":
    apiKey = process.env.ANTHROPIC_API_KEY  // Reads from .env
    break
  case "google":
    apiKey = process.env.GOOGLE_AI_API_KEY   // Reads from .env
    break
  case "openai":
  default:
    apiKey = process.env.OPENAI_API_KEY      // Reads from .env
    break
}

// Step 3: Call AI service with settings
return await generateInsight(lead, {
  apiKey,                    // From .env file
  model: settings.aiModel,   // From database (user's selection)
  provider: settings.aiProvider,  // From database
  tone: settings.aiTone,     // From database (user's selection)
  focusArea: settings.aiFocusArea,  // From database (user's selection)
})
```

### 5. **AI Service Generates Insight** (`lib/services/ai-service.ts`)
- Builds prompt with tone and focus area instructions
- Calls the appropriate AI API (OpenAI, Anthropic, or Google)
- Returns structured insight data

### 6. **Response Sent Back**
- Insight is saved to database
- Frontend displays the generated insight

## Environment Variables

Add these to your `.env.local` file:

```env
# OpenAI (default)
OPENAI_API_KEY=sk-your-openai-api-key-here

# Anthropic Claude
ANTHROPIC_API_KEY=sk-ant-your-anthropic-api-key-here

# Google Gemini
GOOGLE_AI_API_KEY=your-google-ai-api-key-here
```

## How Settings Flow Through the System

```
User UI (Settings Page)
    ↓ (saves)
Database (user_settings table)
    ↓ (reads when generating insight)
API Route (/api/ai-insights/generate)
    ↓ (reads API key from)
Environment Variables (.env.local)
    ↓ (calls)
AI Service (lib/services/ai-service.ts)
    ↓ (calls)
External AI API (OpenAI/Anthropic/Google)
    ↓ (returns)
AI Insight (saved to database)
```

## Key Points

1. **Tone and Focus Area** are stored in the database and passed to the AI service when generating insights
2. **API Keys** are stored in `.env.local` (never in the database for security)
3. **Model Selection** is stored in the database and used to call the correct AI model
4. **Auto Mode** automatically selects the best model based on lead complexity (GPT-5.2 for complex, GPT-5.2-instant for simple)

