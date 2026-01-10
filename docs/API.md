# Seekter API Documentation

## Base URL
All API routes are prefixed with `/api`

## Authentication
Currently using a mock user ID for development. In production, this will use Supabase Auth.

## Endpoints

### Leads

#### GET /api/leads
Get all leads with optional filters.

**Query Parameters:**
- `source` (optional): `website` | `no-website`
- `status` (optional): `new` | `contacted` | `replied` | `closed` | `lost`
- `q` (optional): Search query string

**Response:**
```json
{
  "leads": [...]
}
```

#### POST /api/leads
Create a new lead.

**Request Body:**
```json
{
  "source": "website" | "no-website",
  "businessName": "string",
  "phone": "string",
  "email": "string",
  "location": "string",
  "category": "string",
  "notes": "string",
  "tags": ["string"],
  "status": "new" | "contacted" | "replied" | "closed" | "lost",
  // Website-specific:
  "websiteUrl": "string",
  "platform": "string",
  "qualitySignals": {...},
  // No-website specific:
  "address": "string",
  "reviewsCount": 0,
  "rating": 0.0,
  "opportunityScore": 0
}
```

#### GET /api/leads/[id]
Get a specific lead by ID.

#### PATCH /api/leads/[id]
Update a lead.

**Request Body:**
```json
{
  "notes": "string",
  "status": "string",
  "tags": ["string"],
  "opportunityScore": 0
}
```

#### DELETE /api/leads/[id]
Delete a lead.

#### PATCH /api/leads/bulk
Bulk update leads.

**Request Body:**
```json
{
  "leadIds": ["uuid"],
  "updates": {
    "status": "string",
    "tags": ["string"]
  }
}
```

### Search

#### POST /api/search/websites
Search for businesses with websites.

**Request Body:**
```json
{
  "niche": "string",
  "city": "string",
  "maxResults": 10,
  "platform": "string"
}
```

**Response:**
```json
{
  "results": [...]
}
```

#### POST /api/search/clients
Search for businesses without websites.

**Request Body:**
```json
{
  "niche": "string",
  "city": "string",
  "maxResults": 10,
  "onlinePresence": "string"
}
```

**Response:**
```json
{
  "results": [...]
}
```

#### GET /api/search-history
Get search history.

**Response:**
```json
{
  "history": [...]
}
```

### Outreach

#### GET /api/outreach
Get all outreach events.

**Response:**
```json
{
  "events": [...]
}
```

#### POST /api/outreach
Create an outreach event.

**Request Body:**
```json
{
  "leadId": "uuid",
  "channel": "email" | "phone" | "socials" | "other",
  "contactedAt": "ISO string",
  "nextFollowUp": "ISO string",
  "outcome": "no-response" | "interested" | "not-interested" | "scheduled" | "closed",
  "notes": "string"
}
```

#### PATCH /api/outreach/[id]
Update an outreach event.

### AI Insights

#### GET /api/ai-insights
Get AI insights.

**Query Parameters:**
- `source` (optional): `website` | `no-website`

**Response:**
```json
{
  "insights": [...]
}
```

#### POST /api/ai-insights/generate
Generate AI insight for a lead.

**Request Body:**
```json
{
  "leadId": "uuid"
}
```

**Response:**
```json
{
  "insight": {...}
}
```

### Saved Searches

#### GET /api/saved-searches
Get saved searches.

**Query Parameters:**
- `source` (optional): `website` | `no-website`

#### POST /api/saved-searches
Save a search.

**Request Body:**
```json
{
  "name": "string",
  "source": "website" | "no-website",
  "criteria": {...}
}
```

#### DELETE /api/saved-searches/[id]
Delete a saved search.

### Settings

#### GET /api/settings
Get user settings.

**Response:**
```json
{
  "settings": {
    "defaultMaxResults": 10,
    "defaultPlatform": "string",
    "aiTone": "string",
    "aiFocusArea": "string"
  }
}
```

#### PATCH /api/settings
Update user settings.

**Request Body:**
```json
{
  "defaultMaxResults": 10,
  "defaultPlatform": "string",
  "aiTone": "string",
  "aiFocusArea": "string"
}
```

