export type LeadSource = 'website' | 'client';

export type Platform = 
  | 'Webflow' 
  | 'WordPress' 
  | 'Wix' 
  | 'Framer' 
  | 'Squarespace'
  | 'Shopify'
  | 'Bubble'
  | 'Adalo'
  | 'Glide'
  | 'Softr'
  | 'Carrd'
  | 'Notion'
  | 'Airtable'
  | 'Zapier'
  | 'Make'
  | 'Drupal'
  | 'Joomla'
  | 'Magento'
  | 'PrestaShop'
  | 'WooCommerce'
  | 'BigCommerce'
  | 'Ghost'
  | 'Strapi'
  | 'Contentful'
  | 'Sanity'
  | 'Other' 
  | 'Any';

// AI Verification types
export type AIDecision = 'PASS' | 'REJECT';

export type ConfidenceTier = 'high' | 'medium' | 'low';

export interface AIVerification {
  decision: AIDecision;
  reason: string;
  confidence: number; // 0-1
}

export interface ScoringBreakdown {
  domainTldCheck: number;       // +20 for passing domain & TLD checks
  cleanHomepageUrl: number;     // +10 for clean homepage URL
  htmlFetched: number;          // +10 for homepage HTML fetched
  commercialCtas: number;       // +15 for commercial CTAs found
  businessIdentity: number;     // +15 for business identity found
  cmsDetected: number;          // +5 for CMS detected
  performanceOk: number;        // +5 for load < 3s
  aiDecision: number;           // +15 for AI decision = PASS
  total: number;
}

export interface ClientScoringBreakdown {
  baseScore: number;            // +50 base score for being a business
  reviewsBonus: number;         // +5-15 based on review count
  ratingBonus: number;          // +2-10 based on rating
  contactBonus: number;         // +5-15 based on contact info availability
  onlinePresenceBonus: number;  // +10 for online presence (social media)
  aiDecision: number;           // +15 for AI decision = PASS
  total: number;
}

export type AIModel = 
  // OpenAI GPT-5.2 Family (Latest)
  | 'gpt-5.2-pro'          // GPT-5.2 Pro - Latest and most capable
  | 'gpt-5.2'              // GPT-5.2 - High performance
  | 'gpt-5.2-mini'         // GPT-5.2 Mini - Fast and efficient
  // OpenAI GPT-4.1 Family
  | 'gpt-4.1'              // GPT-4.1 - Reliable performance
  | 'gpt-4.1-mini'         // GPT-4.1 Mini - Quick responses
  // Auto selection
  | 'auto';                // Auto - Uses GPT-4.1 Mini for balanced cost/performance

export type LeadStatus = 'new' | 'contacted' | 'replied' | 'closed' | 'lost';

export type OutreachChannel = 'email' | 'phone' | 'socials' | 'other';

export interface BaseLead {
  id: string;
  businessName: string;
  phone?: string;
  phoneFromSnippet?: string; // Phone extracted from Google snippet (if different from HTML phone)
  additionalPhones?: string[]; // Additional phone numbers found (if more than one)
  email?: string;
  emailFromSnippet?: string; // Email extracted from Google snippet (if different from HTML email)
  location: string;
  category: string;
  notes: string;
  tags: string[];
  status?: LeadStatus;
  createdAt: string;
  updatedAt: string;
  // AI Verification fields
  aiVerified?: boolean;
  aiDecision?: AIDecision;
  aiReason?: string;
  aiConfidence?: number; // 0-1
  confidenceScore?: number; // 0-100 (total scoring)
  confidenceTier?: ConfidenceTier;
  scoringBreakdown?: ScoringBreakdown | ClientScoringBreakdown;
  // Rejection tracking
  isRejected?: boolean;
  rejectionReason?: string;
}

export interface DetectedTechnology {
  name: string;
  category: string;
  confidence: number;
  version?: string;
}

export interface WebsiteTechnologies {
  // Displayed technologies
  cms?: DetectedTechnology[];
  hosting?: DetectedTechnology[];
  analytics?: DetectedTechnology[];
  marketing?: DetectedTechnology[];
  ecommerce?: DetectedTechnology[];
  // Hidden technologies (stored for AI insights)
  crm?: DetectedTechnology[];
  emailMarketing?: DetectedTechnology[];
  liveChat?: DetectedTechnology[];
  forms?: DetectedTechnology[];
  booking?: DetectedTechnology[];
  payments?: DetectedTechnology[];
  tagManagers?: DetectedTechnology[];
}

/** Signals on website leads: agency_footer = may be harder to convert; may_need_update = older site, good for redesign; might_be_fresh = recently updated */
export type WebsiteRedFlag = 'agency_footer' | 'may_need_update' | 'might_be_fresh' | 'outdated_copyright'

export interface WebsiteLead extends BaseLead {
  source: 'website';
  websiteUrl: string;
  platform: Platform;
  qualitySignals?: {
    hasMetaDescription: boolean;
    hasOpenGraph: boolean;
    mobileFriendly: boolean;
    loadSpeed?: 'fast' | 'medium' | 'slow';
  };
  technologies?: WebsiteTechnologies;
  opportunityScore?: number;
  /** Signals: agency footer, may need update (older site), might be fresh (recently updated). outdated_copyright kept for backward compat, shown as may_need_update */
  redFlags?: WebsiteRedFlag[];
}

export interface ClientLead extends BaseLead {
  source: 'client';
  address: string;
  reviewsCount?: number;
  rating?: number;
  website?: string | null;
  opportunityScore?: number;
  scoringBreakdown?: ClientScoringBreakdown;
  onlinePresence?: {
    hasPresence: boolean;
    details?: string[]; // e.g., ["Website", "Facebook", "Instagram"]
  };
}

export type Lead = WebsiteLead | ClientLead;

export interface SearchCriteria {
  niche?: string;
  city?: string;
  maxResults: number;
  platform?: Platform;
  onlinePresence?: string;
}

export interface SearchRun {
  id: string;
  source: LeadSource;
  criteria: SearchCriteria;
  timestamp: string;
  resultsCount: number;
  leads: string[]; // Lead IDs
}

export interface OutreachEvent {
  id: string;
  leadId: string;
  channel: OutreachChannel;
  contactedAt: string;
  nextFollowUp?: string;
  outcome?: 'no-response' | 'interested' | 'not-interested' | 'scheduled' | 'closed';
  notes?: string;
}

export interface AiInsight {
  id: string;
  leadId: string;
  leadName: string;
  source: LeadSource;
  summary: string;
  whatToPitch: string;
  urgencySignals: string[];
  talkingPoints: string[];
  opportunityScore: number;
  generatedAt: string;
}

export interface SavedSearch {
  id: string;
  name: string;
  source: LeadSource;
  criteria: SearchCriteria;
  createdAt: string;
  autoDeleteDays: number | null; // null means "never"
}

export type AutoDeleteOption = 7 | 30 | 60 | null;

