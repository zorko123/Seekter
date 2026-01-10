# AI Model Setup Guide

## Database Migration Required

You need to add two new columns to the `user_settings` table:

```sql
ALTER TABLE user_settings
ADD COLUMN ai_model TEXT DEFAULT 'gpt-4o',
ADD COLUMN ai_provider TEXT DEFAULT 'openai',
ADD COLUMN ai_auto_mode BOOLEAN DEFAULT false;
```

Run this migration in your Supabase SQL editor.

## Supported AI Models

### OpenAI
- `gpt-4o` - Latest GPT-4 Optimized (recommended)
- `gpt-4-turbo` - GPT-4 Turbo
- `gpt-4` - GPT-4
- `gpt-3.5-turbo` - GPT-3.5 Turbo (cheaper)

### Anthropic Claude
- `claude-3-5-sonnet` - Claude 3.5 Sonnet (recommended)
- `claude-3-opus` - Claude 3 Opus
- `claude-3-sonnet` - Claude 3 Sonnet

### Google Gemini
- `gemini-1.5-pro` - Gemini 1.5 Pro
- `gemini-1.5-flash` - Gemini 1.5 Flash

### Auto Mode
- `auto` - Automatically selects best model based on lead complexity

## Environment Variables

Add these to `.env.local`:

```env
# OpenAI
OPENAI_API_KEY=your_key_here

# Anthropic Claude
ANTHROPIC_API_KEY=your_key_here

# Google Gemini
GOOGLE_AI_API_KEY=your_key_here
```

## How Auto Mode Works

When `ai_auto_mode` is enabled:
- Complex leads (opportunity score > 70): Uses GPT-4o
- Simple leads: Uses GPT-3.5-turbo
- Falls back to mock if no API keys available

