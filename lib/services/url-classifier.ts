/**
 * URL Classifier Service
 * 
 * Comprehensive URL filtering to distinguish between:
 * - Real business websites
 * - Government/municipal sites
 * - Social media profiles
 * - Technical/system subdomains
 * - Other non-business pages
 */

export type URLType = "website" | "social-media" | "government" | "engagement-platform" | "technical" | "other"

export interface URLClassification {
  type: URLType
  platform?: "facebook" | "instagram" | "twitter" | "linkedin" | "youtube" | "tiktok" | "pinterest" | "reddit" | "other"
  reason?: string
}

// =============================================================================
// GOVERNMENT TLD PATTERNS
// =============================================================================

/**
 * Government domain TLD patterns (reject if root domain ends with these)
 */
const GOVERNMENT_TLD_PATTERNS = [
  // Primary government TLDs
  ".gov",
  ".mil",
  ".edu",
  ".int",
  
  // US state-specific (gov.*)
  ".gov.us",
  
  // Country-specific government patterns
  ".gov.uk",
  ".gov.au",
  ".gov.ca",
  ".gov.nz",
  ".gov.in",
  ".gov.br",
  ".gov.za",
  ".gov.sg",
  ".gov.ie",    // Ireland
  ".gov.nl",    // Netherlands
  ".gov.be",    // Belgium
  ".gov.at",    // Austria
  ".gov.ch",    // Switzerland
  ".gov.pl",    // Poland
  ".gov.cz",    // Czech Republic
  ".gov.hu",    // Hungary
  ".gov.sk",    // Slovakia
  ".gov.il",    // Israel
  ".gov.hk",    // Hong Kong
  ".gov.my",    // Malaysia
  ".gov.ph",    // Philippines
  ".gov.ae",    // UAE
  
  // French government
  ".gouv.fr",
  ".gouv.be",
  ".gouv.qc.ca",  // Quebec
  
  // Spanish/Portuguese government
  ".gob.es",
  ".gob.mx",
  ".gob.ar",
  ".gob.cl",
  ".gob.pe",
  ".gob.co",
  ".gob.ve",
  
  // Asian government patterns
  ".go.jp",
  ".go.kr",
  ".go.id",
  ".go.th",
  ".go.ke",    // Kenya
  ".go.tz",    // Tanzania
  
  // German government
  ".bund.de",
  ".bayern.de",
  ".nrw.de",
  
  // Italian government
  ".gov.it",
  ".regione.it",
  
  // Nordic government
  ".gov.se",    // Sweden
  ".gov.no",    // Norway
  ".gov.dk",    // Denmark
  ".gov.fi",    // Finland
  
  // Other patterns
  ".gc.ca",     // Government of Canada
  ".europa.eu", // EU
  ".un.org",    // United Nations
  ".nato.int",  // NATO
  
  // Education/Academic (not businesses)
  ".edu",
  ".edu.au",
  ".ac.uk",
  ".edu.sg",
  ".edu.hk",
]

// =============================================================================
// MUNICIPAL/GOVERNMENT KEYWORD PATTERNS  
// =============================================================================

/**
 * Keywords in domain that indicate government/municipal sites
 * Reject if root domain OR full domain contains ANY of these
 */
const MUNICIPAL_DOMAIN_KEYWORDS = [
  "city",
  "municipal",
  "municipality",
  "council",
  "borough",
  "prefecture",
  "province",
  "county",
  "district",
  "region",
  "state",
  "ministry",
  "department",
  "authority",
  "publicworks",
  "infrastructure",
  "transport",
  "transit",
  "planning",
  "urban",
  "development",
  "townof",
  "villageof",
  "cityof",
  "countyof",
  "stateof",
  "communityof",
  "townhall",
  "cityhall",
  "courthouse",
  "police",
  "fire",
  "sheriff",
  "publicsafety",
  "publichealth",
  "recreation",
  "parks",
  "library",
  "school",
  "schooldistrict",
]

// =============================================================================
// CIVIC ENGAGEMENT PLATFORM PATTERNS
// =============================================================================

/**
 * Civic engagement platform keywords in domain
 */
const ENGAGEMENT_PLATFORM_KEYWORDS = [
  "getinvolved",
  "participate",
  "engage",
  "consult",
  "haveyoursay",
  "openconsultation",
  "publicinput",
  "citizenlab",
  "bangthetable",
  "engagementhub",
  "yoursay",
  "publiccomment",
  "citizenparticipation",
  "communityvoice",
  "townhall",
  "publicforum",
]

// =============================================================================
// SOCIAL MEDIA / UGC PLATFORM PATTERNS
// =============================================================================

/**
 * Social media and UGC platform patterns (non-owned sites)
 */
const SOCIAL_MEDIA_PATTERNS: Array<[string, "facebook" | "instagram" | "twitter" | "linkedin" | "youtube" | "tiktok" | "pinterest" | "reddit" | "other"]> = [
  ["facebook.com", "facebook"],
  ["fb.com", "facebook"],
  ["fb.me", "facebook"],
  ["instagram.com", "instagram"],
  ["instagr.am", "instagram"],
  ["linkedin.com", "linkedin"],
  ["twitter.com", "twitter"],
  ["x.com", "twitter"],
  ["tiktok.com", "tiktok"],
  ["youtube.com", "youtube"],
  ["youtu.be", "youtube"],
  ["pinterest.com", "pinterest"],
  ["pin.it", "pinterest"],
  ["reddit.com", "reddit"],
  ["redd.it", "reddit"],
]

/**
 * Other UGC/non-owned site patterns
 */
const UGC_PLATFORM_PATTERNS = [
  "medium.com",
  "notion.site",
  "notion.so",
  "substack.com",
  "github.io",
  "github.com",
  "gitlab.com",
  "bitbucket.org",
  "wordpress.com",   // Free WordPress (not self-hosted)
  "blogspot.com",
  "blogger.com",
  "tumblr.com",
  "wix.com",         // Free Wix
  "weebly.com",
  "carrd.co",
  "linktree.com",
  "linktr.ee",
  "beacons.ai",
  "bio.link",
]

// =============================================================================
// FORUM AND COMMUNITY PATTERNS
// =============================================================================

const FORUM_PATTERNS = [
  "stackexchange.com",
  "stackoverflow.com",
  "quora.com",
  "dev.to",
  "wikipedia.org",
  "wikimedia.org",
  "fandom.com",
  "wikia.com",
  "discord.gg",
  "discord.com",
  "slack.com",
  "teams.microsoft.com",
]

// =============================================================================
// DIRECTORY AND BOOKING PATTERNS
// =============================================================================

const DIRECTORY_PATTERNS = [
  "yelp.com",
  "tripadvisor.com",
  "booking.com",
  "airbnb.com",
  "foursquare.com",
  "yellowpages.com",
  "yellowpages.net",
  "whitepages.com",
  "manta.com",
  "bbb.org",
  "google.com",
  "maps.google.com", // Fixed: was "maps.google" and "google.maps"
  "apple.com",
]

// =============================================================================
// TECHNICAL SUBDOMAIN PATTERNS
// =============================================================================

/**
 * Technical/system subdomains (not real websites)
 * Reject if domain starts with these
 */
const TECHNICAL_SUBDOMAIN_PREFIXES = [
  "api.",
  "cdn.",
  "static.",
  "assets.",
  "img.",
  "images.",
  "media.",
  "files.",
  "docs.",
  "doc.",
  "support.",
  "help.",
  "status.",
  "monitor.",
  "monitoring.",
  "error.",
  "errors.",
  "logs.",
  "log.",
  "analytics.",
  "tracking.",
  "pixel.",
  "mail.",
  "smtp.",
  "ftp.",
  "admin.",
  "backend.",
  "dashboard.",
  "app.",
  "staging.",
  "dev.",
  "test.",
  "demo.",
  "beta.",
  "alpha.",
  "preview.",
  "sandbox.",
  "internal.",
  "intranet.",
  "vpn.",
  "sso.",
  "auth.",
  "login.",
  "signin.",
  "signup.",
  "register.",
  "account.",
  "accounts.",
  "billing.",
  "pay.",
  "payment.",
  "checkout.",
  "cart.",
  "shop.",      // Often separate e-commerce subdomain
  "store.",     // Often separate e-commerce subdomain
  "careers.",
  "jobs.",
  "investor.",
  "investors.",
  "ir.",
  "press.",
  "newsroom.",
  "news.",
  "blog.",
]

// =============================================================================
// URL PATH REJECTION PATTERNS
// =============================================================================

/**
 * Hard reject paths (always reject if URL path contains these)
 */
const HARD_REJECT_PATH_PATTERNS = [
  "/projects",
  "/project",
  "/initiatives",
  "/programs",
  "/public",
  "/infrastructure",
  "/transport",
  "/roads",
  "/highways",
  "/transit",
  "/consultation",
  "/consultations",
  "/participation",
  "/planning",
  "/regulation",
  "/regulations",
  "/policy",
  "/policies",
  "/civic",
  "/community",
  "/news",
  "/blog",
  "/events",
  "/careers",
  "/jobs",
  "/tenders",
  "/procurement",
  "/bids",
  "/rfp",
  "/rfi",
  "/government",
  "/municipal",
  "/council",
  "/mayor",
  "/permits",
  "/licenses",
  "/zoning",
  "/ordinances",
  "/resolutions",
  "/minutes",
  "/agendas",
  "/meetings",
  "/elections",
  "/voting",
  "/budget",
  "/finance",
  "/taxes",
  "/assessment",
  "/services",    // Often government services pages
  "/departments",
  "/agencies",
  
  // Legacy reject patterns
  "/r/",
  "/comments/",
  "/thread/",
  "/forum/",
  "/post/",
  "/article/",
  "/help/",
  "/support/",
  "/docs/",
  "/watch/",
  "/video/",
  "/privacy/",
  "/privacy-policy",
  "/terms/",
  "/terms-of-service",
  "/login/",
  "/signup/",
  "/register/",
  "/account/",
  "/auth/",
]

/**
 * Allowed path patterns (language codes and homepage variants)
 * These are explicitly allowed even if path depth > 1
 */
const ALLOWED_PATH_PATTERNS = [
  "/",
  "/en",
  "/en-us",
  "/en-gb",
  "/en-au",
  "/en-ca",
  "/de",
  "/de-de",
  "/de-at",
  "/de-ch",
  "/fr",
  "/fr-fr",
  "/fr-ca",
  "/fr-be",
  "/es",
  "/es-es",
  "/es-mx",
  "/it",
  "/it-it",
  "/nl",
  "/nl-nl",
  "/nl-be",
  "/pt",
  "/pt-br",
  "/pt-pt",
  "/pl",
  "/ru",
  "/ja",
  "/ko",
  "/zh",
  "/zh-cn",
  "/zh-tw",
  "/ar",
  "/he",
  "/sv",
  "/no",
  "/da",
  "/fi",
  "/tr",
  "/cs",
  "/hu",
  "/el",
  "/th",
  "/vi",
  "/id",
  "/ms",
  "/home",
  "/index",
  "/main",
  "/welcome",
]

// =============================================================================
// HTML CONTENT REJECTION PATTERNS
// =============================================================================

/**
 * HTML content patterns that indicate government/municipal sites
 */
export const GOVERNMENT_HTML_PATTERNS = [
  "© City of",
  "© Municipality",
  "© Government",
  "© Town of",
  "© County of",
  "© State of",
  "© Province of",
  "Ministry of",
  "Department of",
  "Public Authority",
  "Official Website of",
  "Official Site of",
  "Government of",
  "Municipal Government",
  "City Government",
  "Town Government",
  "County Government",
  "State Government",
  "Federal Government",
  "Local Government",
  "Public Works",
  "City Council",
  "Town Council",
  "County Council",
  "Board of Supervisors",
  "City Hall",
  "Town Hall",
  "Mayor's Office",
  "City Manager",
  "Town Manager",
  "County Executive",
  "Public Safety",
  "Police Department",
  "Fire Department",
  "Sheriff's Office",
  "Parks and Recreation",
  "Public Library",
  "School District",
  "Unified School",
  "Public Schools",
  "Clerk's Office",
  "Treasurer's Office",
  "Assessor's Office",
  "Planning Commission",
  "Zoning Board",
  "Building Department",
  "Code Enforcement",
  "Public Utilities",
  "Water Department",
  "Sewer Department",
  "Sanitation Department",
  "Transit Authority",
  "Transportation Department",
  "All Rights Reserved by",
]

// =============================================================================
// EMAIL REJECTION PATTERNS
// =============================================================================

/**
 * Email patterns that indicate government/system emails (not real businesses)
 */
export const REJECTED_EMAIL_PATTERNS = [
  "@city.",
  "@municipality.",
  "@gov.",
  "@government.",
  "@council.",
  "@county.",
  "@state.",
  "@town.",
  "@village.",
  "@borough.",
  "@district.",
  "@sentry.io",
  "ingest.sentry.io",
  "@rollbar.com",
  "@bugsnag.com",
  "@airbrake.io",
  "@raygun.io",
  "@honeybadger.io",
  "@wixpress.com",           // Wix system emails
  "@sentry-next.wixpress.com", // Wix Sentry monitoring emails
  "@noreply",
  "@no-reply",
  "@donotreply",
  "@do-not-reply",
  "@mailer-daemon",
  "@postmaster",
  "@support.",
  "@help.",
  "@info@",          // Often generic, but allowed elsewhere
  "@notifications.",
  "@alerts.",
  "@system.",
  "@automated.",
  "@auto.",
  "@service.",
  "@api.",
  "@webhook.",
  "@tracking.",
  "@analytics.",
  "@monitoring.",
]

/**
 * Placeholder/fake email patterns that should be rejected
 * These are commonly used in templates, examples, or placeholder content
 */
export const PLACEHOLDER_EMAIL_PATTERNS = [
  "user@domain.com",
  "example@example.com",
  "test@test.com",
  "sample@sample.com",
  "demo@demo.com",
  "info@domain.com",
  "contact@domain.com",
  "email@domain.com",
  "mail@domain.com",
  "admin@domain.com",
  "user@example.com",
  "test@example.com",
  "sample@example.com",
  "demo@example.com",
  "info@example.com",
  "contact@example.com",
  "email@example.com",
  "mail@example.com",
  "admin@example.com",
  "placeholder@",
  "your-email@",
  "your.email@",
  "@placeholder",
  "@example",
  "@domain",
  "@test",
  "@sample",
  "@demo",
]

// =============================================================================
// MAIN FILTERING FUNCTIONS
// =============================================================================

/**
 * Comprehensive URL filtering function
 * Returns true if URL should be filtered out (rejected)
 */
export function shouldFilterUrl(url: string): boolean {
  try {
    const urlObj = new URL(url)
    const hostname = urlObj.hostname.toLowerCase()
    const pathname = urlObj.pathname.toLowerCase()
    
    // Check for email-like URLs with @ in domain
    if (hostname.includes("@")) {
      return true
    }
    
    // 1. Check government TLD patterns
    if (isGovernmentTLD(hostname)) {
      return true
    }
    
    // 2. Check municipal/government keywords in domain
    if (hasMunicipalKeywords(hostname)) {
      return true
    }
    
    // 3. Check civic engagement platform keywords
    if (hasEngagementPlatformKeywords(hostname)) {
      return true
    }
    
    // 4. Check social media patterns (must be exact domain match or subdomain)
    if (SOCIAL_MEDIA_PATTERNS.some(([pattern]) => {
      // Exact match
      if (hostname === pattern) return true
      // Subdomain match (e.g., www.twitter.com, mobile.twitter.com)
      if (hostname.endsWith('.' + pattern)) return true
      // For short patterns like x.com, check if it's the domain or subdomain
      if (hostname === pattern || hostname.endsWith('.' + pattern)) return true
      return false
    })) {
      return true
    }
    
    // 5. Check UGC platform patterns (must be exact domain match or subdomain)
    if (UGC_PLATFORM_PATTERNS.some(pattern => {
      // Exact match
      if (hostname === pattern) return true
      // Subdomain match (e.g., username.medium.com, site.github.io)
      if (hostname.endsWith('.' + pattern)) return true
      return false
    })) {
      return true
    }
    
    // 6. Check forum patterns (must be exact domain match or subdomain)
    if (FORUM_PATTERNS.some(pattern => {
      // Exact match
      if (hostname === pattern) return true
      // Subdomain match (e.g., stackoverflow.com, subdomain.quora.com)
      if (hostname.endsWith('.' + pattern)) return true
      return false
    })) {
      return true
    }
    
    // 7. Check directory/booking platform patterns (must be exact domain match or subdomain)
    if (DIRECTORY_PATTERNS.some(pattern => {
      // Exact match
      if (hostname === pattern) return true
      // Subdomain match (e.g., www.yelp.com, business.tripadvisor.com)
      if (hostname.endsWith('.' + pattern)) return true
      return false
    })) {
      return true
    }
    
    // 8. Check technical subdomain prefixes
    if (isTechnicalSubdomain(hostname)) {
      return true
    }
    
    // 9. Check URL path patterns
    if (shouldRejectPath(pathname)) {
      return true
    }
    
    return false
  } catch {
    // If URL parsing fails, filter it out
    return true
  }
}

/**
 * Check if hostname ends with a government TLD
 */
function isGovernmentTLD(hostname: string): boolean {
  return GOVERNMENT_TLD_PATTERNS.some(pattern => {
    // Handle patterns like ".gov" that need to match end OR ".gov."
    if (hostname.endsWith(pattern)) {
      return true
    }
    // Also check for subdomains of government domains (e.g., data.gov.uk)
    if (hostname.includes(pattern + ".") || hostname.includes(pattern)) {
      const parts = hostname.split(".")
      const joined = "." + parts.slice(-2).join(".")
      const joinedThree = parts.length >= 3 ? "." + parts.slice(-3).join(".") : ""
      
      if (pattern === joined || pattern === joinedThree) {
        return true
      }
    }
    return false
  })
}

/**
 * Check if hostname contains municipal/government keywords
 */
function hasMunicipalKeywords(hostname: string): boolean {
  // Remove common suffixes for checking
  const cleanHostname = hostname.replace(/\.(com|org|net|co|io|gov|edu)(\.[a-z]{2})?$/, "")
  
  return MUNICIPAL_DOMAIN_KEYWORDS.some(keyword => {
    // Check exact word match or compound words
    const regex = new RegExp(`(^|\\.|-)${keyword}($|\\.|-)`, "i")
    return regex.test(cleanHostname) || cleanHostname.includes(keyword)
  })
}

/**
 * Check if hostname contains civic engagement platform keywords
 */
function hasEngagementPlatformKeywords(hostname: string): boolean {
  return ENGAGEMENT_PLATFORM_KEYWORDS.some(keyword => hostname.includes(keyword))
}

/**
 * Check if hostname starts with a technical subdomain prefix
 */
function isTechnicalSubdomain(hostname: string): boolean {
  return TECHNICAL_SUBDOMAIN_PREFIXES.some(prefix => hostname.startsWith(prefix))
}

/**
 * Check if URL path should be rejected
 */
function shouldRejectPath(pathname: string): boolean {
  // Allow explicitly allowed paths
  if (ALLOWED_PATH_PATTERNS.some(pattern => {
    if (pattern === "/") {
      return pathname === "/" || pathname === ""
    }
    return pathname === pattern || pathname.startsWith(pattern + "/") || pathname === pattern + "/"
  })) {
    return false
  }
  
  // Check hard reject patterns
  if (HARD_REJECT_PATH_PATTERNS.some(pattern => pathname.includes(pattern))) {
    return true
  }
  
  // Soft reject: deep paths (more than 2 levels) that aren't homepages
  const pathDepth = pathname.split("/").filter(p => p.length > 0).length
  if (pathDepth > 2) {
    // Allow if it's clearly a product/service page
    const businessPaths = ["/about", "/contact", "/services", "/pricing", "/portfolio", "/team"]
    if (!businessPaths.some(p => pathname.startsWith(p))) {
      return true
    }
  }
  
  return false
}

/**
 * Check if HTML content indicates a government/municipal site
 */
export function hasGovernmentHtmlContent(html: string): boolean {
  const htmlLower = html.toLowerCase()
  
  return GOVERNMENT_HTML_PATTERNS.some(pattern => 
    htmlLower.includes(pattern.toLowerCase())
  )
}

/**
 * Check if email matches rejected patterns (government/system emails)
 */
export function isRejectedEmail(email: string): boolean {
  const emailLower = email.toLowerCase()
  
  return REJECTED_EMAIL_PATTERNS.some(pattern => 
    emailLower.includes(pattern.toLowerCase())
  )
}

/**
 * Check if email is a placeholder/fake email (template or example)
 */
export function isPlaceholderEmail(email: string): boolean {
  const emailLower = email.toLowerCase().trim()
  
  // First check: email must contain @ symbol
  if (!emailLower.includes("@")) {
    return true
  }
  
  // Check against placeholder patterns
  if (PLACEHOLDER_EMAIL_PATTERNS.some(pattern => 
    emailLower.includes(pattern.toLowerCase())
  )) {
    return true
  }
  
  // Check for error tracking and service emails (Sentry, Rollbar, etc.)
  // These are technical service emails, not real business emails
  const serviceEmailDomains = [
    "ingest.sentry.io",
    "sentry.io",
    "rollbar.com",
    "bugsnag.com",
    "airbrake.io",
    "raygun.io",
    "honeybadger.io",
  ]
  // Extract domain from email and check if it ends with service domain
  const emailDomainMatch = emailLower.match(/@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/)
  if (emailDomainMatch) {
    const emailDomain = emailDomainMatch[1].toLowerCase()
    // Check if domain ends with any service domain (handles subdomains like o382617.ingest.sentry.io)
    if (serviceEmailDomains.some(domain => emailDomain === domain || emailDomain.endsWith(`.${domain}`))) {
      return true
    }
  }
  
  // Check for common placeholder patterns
  // Email domain is just "domain.com", "example.com", "test.com", etc.
  const domainMatch = emailLower.match(/@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/)
  if (domainMatch) {
    const domain = domainMatch[1].toLowerCase()
    const placeholderDomains = [
      "domain.com",
      "example.com",
      "test.com",
      "sample.com",
      "demo.com",
      "placeholder.com",
      "example.org",
      "test.org",
      "example.net",
      "test.net",
    ]
    if (placeholderDomains.includes(domain)) {
      return true
    }
  }
  
  // Check if email username is a placeholder word
  const usernameMatch = emailLower.match(/^([a-zA-Z0-9._%+-]+)@/)
  if (usernameMatch) {
    const username = usernameMatch[1].toLowerCase()
    const placeholderUsernames = [
      "user",
      "example",
      "test",
      "sample",
      "demo",
      "placeholder",
      "your-email",
      "your.email",
      "email",
      "mail",
      "contact",
      "info",
    ]
    // Only reject if username is exactly one of these placeholder words
    if (placeholderUsernames.includes(username)) {
      // But allow if domain is clearly real (not domain.com, example.com, etc.)
      const domainMatch = emailLower.match(/@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/)
      if (domainMatch) {
        const domain = domainMatch[1].toLowerCase()
        const placeholderDomains = ["domain.com", "example.com", "test.com", "sample.com", "demo.com", "placeholder.com"]
        if (placeholderDomains.includes(domain)) {
          return true
        }
      }
    }
  }
  
  return false
}

/**
 * Check if a URL is a government website
 */
export function isGovernmentUrl(url: string): boolean {
  try {
    const urlObj = new URL(url)
    const hostname = urlObj.hostname.toLowerCase()
    
    // Check TLD
    if (isGovernmentTLD(hostname)) {
      return true
    }
    
    // Check municipal keywords
    if (hasMunicipalKeywords(hostname)) {
      return true
    }
    
    return false
  } catch {
    return false
  }
}

/**
 * Check if a URL is a social media URL
 */
export function isSocialMediaUrl(url: string): boolean {
  try {
    const urlObj = new URL(url)
    const hostname = urlObj.hostname.toLowerCase()
    
    // Must be exact domain match or subdomain
    return SOCIAL_MEDIA_PATTERNS.some(([pattern]) => {
      // Exact match
      if (hostname === pattern) return true
      // Subdomain match (e.g., www.twitter.com, mobile.twitter.com)
      if (hostname.endsWith('.' + pattern)) return true
      return false
    })
  } catch {
    return false
  }
}

/**
 * Classify a URL
 */
export function classifyUrl(url: string): URLClassification {
  try {
    const urlObj = new URL(url)
    const hostname = urlObj.hostname.toLowerCase()
    
    // Check government
    if (isGovernmentUrl(url)) {
      return { type: "government", reason: "Government/municipal domain" }
    }
    
    // Check social media (must be exact domain match or subdomain)
    for (const [pattern, platform] of SOCIAL_MEDIA_PATTERNS) {
      // Exact match
      if (hostname === pattern) {
        return { type: "social-media", platform, reason: `Social media: ${platform}` }
      }
      // Subdomain match (e.g., www.twitter.com, mobile.twitter.com)
      if (hostname.endsWith('.' + pattern)) {
        return { type: "social-media", platform, reason: `Social media: ${platform}` }
      }
    }
    
    // Check engagement platforms
    if (hasEngagementPlatformKeywords(hostname)) {
      return { type: "engagement-platform", reason: "Civic engagement platform" }
    }
    
    // Check technical subdomains
    if (isTechnicalSubdomain(hostname)) {
      return { type: "technical", reason: "Technical/system subdomain" }
    }
    
    // It's a regular website
    return { type: "website" }
  } catch {
    return { type: "other", reason: "Invalid URL" }
  }
}

/**
 * Get social media platform name from URL
 */
export function getSocialMediaPlatform(url: string): string | null {
  const classification = classifyUrl(url)
  if (classification.type === "social-media" && classification.platform) {
    const platformMap: Record<string, string> = {
      facebook: "Facebook",
      instagram: "Instagram",
      twitter: "Twitter",
      linkedin: "LinkedIn",
      youtube: "YouTube",
      tiktok: "TikTok",
      pinterest: "Pinterest",
      reddit: "Reddit",
    }
    return platformMap[classification.platform] || "Social Media"
  }
  return null
}

/**
 * Normalize a domain/URL for deduplication
 * - Remove www
 * - Remove tracking params
 * - Lowercase everything
 * - Return just the domain (no path, no protocol)
 */
export function normalizeDomain(url: string): string {
  try {
    const urlObj = new URL(url)
    let hostname = urlObj.hostname.toLowerCase()
    
    // Remove www. prefix
    if (hostname.startsWith("www.")) {
      hostname = hostname.substring(4)
    }
    
    return hostname
  } catch {
    // If URL parsing fails, try to extract domain manually
    let domain = url.toLowerCase()
    
    // Remove protocol
    domain = domain.replace(/^https?:\/\//, "")
    
    // Remove www
    if (domain.startsWith("www.")) {
      domain = domain.substring(4)
    }
    
    // Remove path and query
    const pathIndex = domain.indexOf("/")
    if (pathIndex !== -1) {
      domain = domain.substring(0, pathIndex)
    }
    
    // Remove port
    const portIndex = domain.indexOf(":")
    if (portIndex !== -1) {
      domain = domain.substring(0, portIndex)
    }
    
    return domain
  }
}

/**
 * Normalize a full URL (keeps protocol and path, but normalizes domain and removes tracking params)
 */
export function normalizeUrl(url: string): string {
  try {
    const urlObj = new URL(url)
    
    // Normalize hostname
    let hostname = urlObj.hostname.toLowerCase()
    if (hostname.startsWith("www.")) {
      hostname = hostname.substring(4)
    }
    
    // Remove tracking parameters
    const trackingParams = [
      "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
      "fbclid", "gclid", "ref", "source", "campaign", "medium",
      "_ga", "_gid", "mc_cid", "mc_eid"
    ]
    
    urlObj.searchParams.forEach((value, key) => {
      if (trackingParams.some(param => key.toLowerCase().includes(param.toLowerCase()))) {
        urlObj.searchParams.delete(key)
      }
    })
    
    // Reconstruct URL with normalized hostname
    urlObj.hostname = hostname
    
    return urlObj.toString()
  } catch {
    // If parsing fails, return original
    return url
  }
}

/**
 * Get rejection reason for a URL (useful for logging)
 * Always returns a reason string, never null
 */
export function getUrlRejectionReason(url: string): string {
  try {
    const urlObj = new URL(url)
    const hostname = urlObj.hostname.toLowerCase()
    const pathname = urlObj.pathname.toLowerCase()
    
    // Check for email-like URLs
    if (hostname.includes("@")) {
      return "Invalid URL format (contains @)"
    }
    
    // Check classification first (social media, government, etc.)
    const classification = classifyUrl(url)
    if (classification.type !== "website") {
      return classification.reason || `Filtered: ${classification.type}`
    }
    
    // Check government TLD
    if (isGovernmentTLD(hostname)) {
      return "Government or municipal domain"
    }
    
    // Check municipal keywords
    if (hasMunicipalKeywords(hostname)) {
      return "Municipal or government keywords in domain"
    }
    
    // Check engagement platforms
    if (hasEngagementPlatformKeywords(hostname)) {
      return "Civic engagement platform"
    }
    
    // Check social media (already handled by classifyUrl, but double-check)
    if (SOCIAL_MEDIA_PATTERNS.some(([pattern]) => {
      if (hostname === pattern) return true
      if (hostname.endsWith('.' + pattern)) return true
      return false
    })) {
      return "Social media platform"
    }
    
    // Check UGC platforms (must be exact domain match or subdomain)
    if (UGC_PLATFORM_PATTERNS.some(pattern => {
      if (hostname === pattern) return true
      if (hostname.endsWith('.' + pattern)) return true
      return false
    })) {
      return "User-generated content platform"
    }
    
    // Check forum patterns (must be exact domain match or subdomain)
    if (FORUM_PATTERNS.some(pattern => {
      if (hostname === pattern) return true
      if (hostname.endsWith('.' + pattern)) return true
      return false
    })) {
      return "Forum or community platform"
    }
    
    // Check directory/booking patterns (must be exact domain match or subdomain)
    if (DIRECTORY_PATTERNS.some(pattern => {
      if (hostname === pattern) return true
      if (hostname.endsWith('.' + pattern)) return true
      return false
    })) {
      return "Directory or booking platform"
    }
    
    // Check technical subdomains
    if (isTechnicalSubdomain(hostname)) {
      return "Technical or system subdomain"
    }
    
    // Check path patterns
    if (shouldRejectPath(pathname)) {
      return "Rejected URL path pattern"
    }
    
    // Default fallback
    return "URL filtered"
  } catch {
    return "Invalid URL format"
  }
}
