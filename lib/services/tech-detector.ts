/**
 * Technology Detection Service using Wappalyzer patterns + Playwright
 * 
 * Two-stage approach:
 * 1. Try pattern matching on HTML/headers (fast, no JS execution)
 * 2. If confidence is low or unknown, use Playwright (slower, with JS execution)
 * 
 * Uses Wappalyzer detection patterns but implements our own matcher
 * to avoid deprecated npm packages.
 */

import { chromium, Browser, Page } from 'playwright'
import type { Platform } from '@/lib/seekter/types'

export interface DetectedTechnology {
  name: string
  category: string
  confidence: number
  version?: string
}

export interface TechnologyDetectionResult {
  platform: Platform
  confidence: 'high' | 'medium' | 'low'
  technologies: {
    // Displayed technologies
    cms?: DetectedTechnology[]
    hosting?: DetectedTechnology[]
    analytics?: DetectedTechnology[]
    marketing?: DetectedTechnology[]
    ecommerce?: DetectedTechnology[]
    // Hidden technologies (stored for AI insights)
    crm?: DetectedTechnology[]
    emailMarketing?: DetectedTechnology[]
    liveChat?: DetectedTechnology[]
    forms?: DetectedTechnology[]
    booking?: DetectedTechnology[]
    payments?: DetectedTechnology[]
    tagManagers?: DetectedTechnology[]
  }
  detectionMethod: 'pattern-matching' | 'playwright'
}

// Technology categories mapping
const DISPLAY_CATEGORIES = {
  cms: ['CMS', 'Site builder'],
  hosting: ['Hosting'],
  analytics: ['Analytics'],
  marketing: ['Marketing'],
  ecommerce: ['Ecommerce'],
} as const

const HIDDEN_CATEGORIES = {
  crm: ['CRM'],
  emailMarketing: ['Email marketing'],
  liveChat: ['Live chat'],
  forms: ['Forms'],
  booking: ['Booking'],
  payments: ['Payments'],
  tagManagers: ['Tag managers'],
} as const

// Map Wappalyzer categories to our categories
const CATEGORY_MAP: Record<string, keyof typeof DISPLAY_CATEGORIES | keyof typeof HIDDEN_CATEGORIES> = {
  'CMS': 'cms',
  'Site builder': 'cms',
  'Hosting': 'hosting',
  'Analytics': 'analytics',
  'Marketing': 'marketing',
  'Ecommerce': 'ecommerce',
  'CRM': 'crm',
  'Email marketing': 'emailMarketing',
  'Live chat': 'liveChat',
  'Forms': 'forms',
  'Booking': 'booking',
  'Payments': 'payments',
  'Tag managers': 'tagManagers',
}

// Map detected technologies to our Platform types
const PLATFORM_MAP: Record<string, Platform> = {
  'Webflow': 'Webflow',
  'WordPress': 'WordPress',
  'Wix': 'Wix',
  'Framer': 'Framer',
  'Squarespace': 'Squarespace',
  'Shopify': 'Shopify',
  'Bubble': 'Bubble',
  'Drupal': 'Drupal',
  'Joomla': 'Joomla',
  'Magento': 'Magento',
  'PrestaShop': 'PrestaShop',
  'WooCommerce': 'WooCommerce',
  'BigCommerce': 'BigCommerce',
  'Ghost': 'Ghost',
  'Strapi': 'Strapi',
  'Contentful': 'Contentful',
  'Sanity': 'Sanity',
}

// Common technology detection patterns (based on Wappalyzer patterns)
const TECHNOLOGY_PATTERNS: Array<{
  name: string
  categories: string[]
  patterns: {
    html?: RegExp[]
    headers?: Array<{ key: string; value: RegExp }>
    scriptSrc?: RegExp[]
    meta?: Array<{ name: string; value: RegExp }>
    js?: string[]
  }
  confidence: number
}> = [
  // CMS / Site Builders
  {
    name: 'Shopify',
    categories: ['Ecommerce', 'CMS'],
    patterns: {
      html: [/shopify/i, /cdn\.shopify/i, /shopifycdn/i, /shopifycloud/i],
      headers: [{ key: 'x-shopify-stage', value: /./ }],
      scriptSrc: [/cdn\.shopify\.com/i, /shopifycdn\.com/i],
    },
    confidence: 100,
  },
  {
    name: 'Webflow',
    categories: ['CMS', 'Site builder'],
    patterns: {
      html: [/webflow\.js/i, /webflow\.css/i, /data-wf-site/i, /made in webflow/i, /powered by webflow/i],
      scriptSrc: [/webflow\.js/i],
    },
    confidence: 100,
  },
  {
    name: 'WordPress',
    categories: ['CMS'],
    patterns: {
      html: [/wp-content/i, /wp-includes/i, /wp-json/i],
      headers: [{ key: 'x-powered-by', value: /wordpress/i }],
      meta: [{ name: 'generator', value: /wordpress/i }],
    },
    confidence: 100,
  },
  {
    name: 'Wix',
    categories: ['CMS', 'Site builder'],
    patterns: {
      html: [/wix\.com/i, /wixstatic/i, /wix-code/i],
      scriptSrc: [/wixstatic\.com/i],
    },
    confidence: 100,
  },
  {
    name: 'Squarespace',
    categories: ['CMS', 'Site builder'],
    patterns: {
      html: [/squarespace\.com/i, /sqs-/i],
      scriptSrc: [/squarespace\.com/i],
    },
    confidence: 100,
  },
  {
    name: 'Framer',
    categories: ['CMS', 'Site builder'],
    patterns: {
      html: [/framer\.com/i, /framerusercontent/i],
      scriptSrc: [/framer\.com/i],
    },
    confidence: 100,
  },
  // Hosting
  {
    name: 'AWS',
    categories: ['Hosting'],
    patterns: {
      headers: [{ key: 'server', value: /amazon/i }, { key: 'x-amz-', value: /./ }],
    },
    confidence: 90,
  },
  {
    name: 'Cloudflare',
    categories: ['Hosting'],
    patterns: {
      headers: [{ key: 'server', value: /cloudflare/i }, { key: 'cf-ray', value: /./ }],
    },
    confidence: 100,
  },
  // Analytics
  {
    name: 'Google Analytics',
    categories: ['Analytics'],
    patterns: {
      scriptSrc: [/google-analytics\.com/i, /googletagmanager\.com/i],
      js: ['ga', 'gtag', 'dataLayer'],
    },
    confidence: 100,
  },
  {
    name: 'Facebook Pixel',
    categories: ['Analytics', 'Marketing'],
    patterns: {
      scriptSrc: [/facebook\.net/i],
      js: ['fbq'],
    },
    confidence: 100,
  },
  // Ecommerce
  {
    name: 'WooCommerce',
    categories: ['Ecommerce'],
    patterns: {
      html: [/woocommerce/i, /wc-/i],
      scriptSrc: [/woocommerce/i],
    },
    confidence: 100,
  },
  {
    name: 'BigCommerce',
    categories: ['Ecommerce'],
    patterns: {
      html: [/bigcommerce/i],
      scriptSrc: [/cdn\.bigcommerce\.com/i],
    },
    confidence: 100,
  },
]

/**
 * Detect technologies using pattern matching (fast, no JS execution)
 */
async function detectWithPatterns(
  html: string,
  url: string,
  headers: Record<string, string>
): Promise<TechnologyDetectionResult> {
  const detected: Array<{ tech: typeof TECHNOLOGY_PATTERNS[0]; confidence: number }> = []
  const htmlLower = html.toLowerCase()
  const urlLower = url.toLowerCase()

  // Extract script sources from HTML
  const scriptSrcs: string[] = []
  const scriptMatches = html.matchAll(/<script[^>]*src=["']([^"']+)["']/gi)
  for (const match of scriptMatches) {
    scriptSrcs.push(match[1])
  }

  // Extract meta tags
  const metaTags: Record<string, string> = {}
  const metaMatches = html.matchAll(/<meta[^>]*(?:name|property)=["']([^"']+)["'][^>]*content=["']([^"']+)["']/gi)
  for (const match of metaMatches) {
    metaTags[match[1].toLowerCase()] = match[2]
  }

  // Check each technology pattern
  for (const tech of TECHNOLOGY_PATTERNS) {
    let matches = 0
    let totalChecks = 0

    // Check HTML patterns
    if (tech.patterns.html) {
      for (const pattern of tech.patterns.html) {
        totalChecks++
        if (pattern.test(htmlLower)) {
          matches++
        }
      }
    }

    // Check header patterns
    if (tech.patterns.headers) {
      for (const headerPattern of tech.patterns.headers) {
        totalChecks++
        const headerValue = headers[headerPattern.key.toLowerCase()]
        if (headerValue && headerPattern.value.test(headerValue.toLowerCase())) {
          matches++
        }
      }
    }

    // Check script source patterns
    if (tech.patterns.scriptSrc) {
      for (const pattern of tech.patterns.scriptSrc) {
        totalChecks++
        if (scriptSrcs.some(src => pattern.test(src))) {
          matches++
        }
      }
    }

    // Check meta tag patterns
    if (tech.patterns.meta) {
      for (const metaPattern of tech.patterns.meta) {
        totalChecks++
        const metaValue = metaTags[metaPattern.name.toLowerCase()]
        if (metaValue && metaPattern.value.test(metaValue.toLowerCase())) {
          matches++
        }
      }
    }

    // If we have matches, add the technology
    if (matches > 0) {
      const confidence = totalChecks > 0 ? Math.round((matches / totalChecks) * tech.confidence) : tech.confidence
      detected.push({ tech, confidence })
    }
  }

  return parseDetectionResults(detected, 'pattern-matching')
}

/**
 * Call the remote tech-detection worker (Render/Fly) when TECH_DETECTION_WORKER_URL is set.
 */
async function callPlaywrightWorker(url: string): Promise<TechnologyDetectionResult | null> {
  const baseUrl = process.env.TECH_DETECTION_WORKER_URL
  if (!baseUrl?.trim()) return null
  const workerUrl = `${baseUrl.replace(/\/$/, '')}/detect`
  try {
    const res = await fetch(workerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(25000), // 25s – fail fast so search can continue with pattern-only
    })
    if (!res.ok) return null
    const data = await res.json()
    return data as TechnologyDetectionResult
  } catch (err) {
    console.error('[Tech Detection] Worker request failed:', err)
    return null
  }
}

/** True when TECH_DETECTION_WORKER_URL points at localhost (local dev). On production (e.g. Render) we never run Playwright locally. */
function isWorkerUrlLocalhost(): boolean {
  const base = process.env.TECH_DETECTION_WORKER_URL?.trim() ?? ''
  if (!base) return true
  try {
    const u = new URL(base)
    return u.hostname === 'localhost' || u.hostname === '127.0.0.1'
  } catch {
    return false
  }
}

/**
 * Detect technologies using Playwright (slower, with JS execution).
 * Uses remote worker when TECH_DETECTION_WORKER_URL is set (e.g. on Vercel → Render).
 * Falls back to local Playwright only when worker URL is unset or localhost; on production (Render URL) we never launch a local browser.
 */
async function detectWithPlaywright(url: string): Promise<TechnologyDetectionResult | null> {
  const workerResult = await callPlaywrightWorker(url)
  if (workerResult) return workerResult
  if (!isWorkerUrlLocalhost()) {
    return null
  }
  let browser: Browser | null = null
  let page: Page | null = null

  try {
    // Launch browser
    browser = await chromium.launch({
      headless: true,
      timeout: 20000, // Hard kill after 20s
    })

    page = await browser.newPage()

    // Set navigation timeout
    page.setDefaultNavigationTimeout(12000) // 12s navigation timeout

    // Navigate with total scan timeout - use 'domcontentloaded' for faster loading
    let navigationSucceeded = false
    try {
      await Promise.race([
        page.goto(url, {
          waitUntil: 'domcontentloaded', // Faster than 'networkidle'
          timeout: 15000, // Total scan timeout: 15s
        }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Navigation timeout')), 15000)
        ),
      ])
      navigationSucceeded = true
    } catch (navError) {
      // Navigation timeout is expected for slow sites, try to get what we have
      if (navError instanceof Error && navError.message === 'Navigation timeout') {
        console.log(`[Tech Detection] Navigation timeout for ${url}, attempting to extract partial content`)
        // Try to get content even if navigation timed out
        try {
          await page.waitForLoadState('domcontentloaded', { timeout: 2000 }).catch(() => {})
        } catch {
          // If we can't even get DOM content, return null
          return null
        }
      } else {
        throw navError
      }
    }

    // Wait a bit for JS to execute (only if navigation succeeded)
    if (navigationSucceeded) {
      await page.waitForTimeout(2000)
    }

    // Get final URL (in case of redirects)
    const finalUrl = page.url()

    // Get HTML and headers
    const html = await page.content()
    const headers: Record<string, string> = {}
    
    // Extract headers from page
    const pageHeaders = await page.evaluate(() => {
      const headers: Record<string, string> = {}
      // Get meta tags
      document.querySelectorAll('meta').forEach((meta) => {
        const name = meta.getAttribute('name') || meta.getAttribute('property')
        if (name) {
          headers[name.toLowerCase()] = meta.getAttribute('content') || ''
        }
      })
      return headers
    })

    // Get JavaScript globals
    const jsGlobals = await page.evaluate(() => {
      const globals: string[] = []
      // Check for common JS libraries
      if ((window as any).jQuery) globals.push('jQuery')
      if ((window as any).React) globals.push('React')
      if ((window as any).Vue) globals.push('Vue')
      if ((window as any).ga) globals.push('ga')
      if ((window as any).gtag) globals.push('gtag')
      if ((window as any).dataLayer) globals.push('dataLayer')
      if ((window as any).fbq) globals.push('fbq')
      return globals
    })

    // Use pattern matching on the fetched content
    return detectWithPatterns(html, finalUrl, { ...headers, ...pageHeaders })
  } catch (error) {
    console.error('Playwright detection error:', error)
    return null
  } finally {
    if (page) await page.close().catch(() => {})
    if (browser) await browser.close().catch(() => {})
  }
}

/**
 * Parse detection results into our format
 */
function parseDetectionResults(
  detected: Array<{ tech: typeof TECHNOLOGY_PATTERNS[0]; confidence: number }>,
  method: 'pattern-matching' | 'playwright'
): TechnologyDetectionResult {
  const technologies: TechnologyDetectionResult['technologies'] = {
    cms: [],
    hosting: [],
    analytics: [],
    marketing: [],
    ecommerce: [],
    crm: [],
    emailMarketing: [],
    liveChat: [],
    forms: [],
    booking: [],
    payments: [],
    tagManagers: [],
  }

  let platform: Platform = 'Other'
  let confidence: 'high' | 'medium' | 'low' = 'low'
  let highestConfidence = 0

  for (const { tech, confidence: techConfidence } of detected) {
    // Map to platform if it's a CMS/Site builder
    if (PLATFORM_MAP[tech.name] && techConfidence > highestConfidence) {
      platform = PLATFORM_MAP[tech.name]
      highestConfidence = techConfidence
    }

    // Categorize technology
    for (const category of tech.categories) {
      const categoryKey = CATEGORY_MAP[category]
      if (categoryKey) {
        const detectedTech: DetectedTechnology = {
          name: tech.name,
          category,
          confidence: techConfidence,
        }

        if (categoryKey in DISPLAY_CATEGORIES) {
          // Display category
          const key = categoryKey as keyof typeof DISPLAY_CATEGORIES
          if (!technologies[key]) {
            technologies[key] = []
          }
          technologies[key]!.push(detectedTech)
        } else {
          // Hidden category
          const key = categoryKey as keyof typeof HIDDEN_CATEGORIES
          if (!technologies[key]) {
            technologies[key] = []
          }
          technologies[key]!.push(detectedTech)
        }
      }
    }
  }

  // Determine confidence
  if (platform !== 'Other') {
    if (highestConfidence >= 90) {
      confidence = 'high'
    } else if (highestConfidence >= 50) {
      confidence = 'medium'
    } else {
      confidence = 'low'
    }
  } else {
    if (highestConfidence >= 90) {
      confidence = 'high'
    } else if (highestConfidence >= 50) {
      confidence = 'medium'
    } else {
      confidence = 'low'
    }
  }

  return {
    platform,
    confidence,
    technologies,
    detectionMethod: method,
  }
}

/**
 * Main detection function with two-stage approach
 */
export async function detectTechnologies(
  url: string,
  html?: string,
  headers?: Record<string, string>
): Promise<TechnologyDetectionResult> {
  // Stage 1: Try pattern matching (fast)
  if (html && headers) {
    console.log(`[Tech Detection] Stage 1: Pattern matching for ${url}`)
    const patternResult = detectWithPatterns(html, url, headers)
    
    // Check if we got a high confidence platform detection
    const result = await patternResult
    if (result.confidence === 'high' && result.platform !== 'Other') {
      console.log(`[Tech Detection] High confidence with pattern matching: ${result.platform}`)
      return result
    }

    // If confidence is medium/low or platform is unknown, proceed to Playwright
    if (result.confidence === 'low' || result.platform === 'Other') {
      console.log(`[Tech Detection] Low confidence or unknown platform, trying Playwright for ${url}`)
      
      // Stage 2: Use Playwright (slower, with JS execution)
      const playwrightResult = await detectWithPlaywright(url)
      
      if (playwrightResult) {
        console.log(`[Tech Detection] Playwright result: ${playwrightResult.platform} (${playwrightResult.confidence})`)
        return playwrightResult
      }
    }

    // If Playwright failed, return pattern matching result anyway
    return result
  }

  // If no HTML/headers provided, try Playwright directly
  console.log(`[Tech Detection] No HTML provided, trying Playwright for ${url}`)
  const playwrightResult = await detectWithPlaywright(url)
  
  if (playwrightResult) {
    return playwrightResult
  }

  // Fallback: return unknown
  return {
    platform: 'Other',
    confidence: 'low',
    technologies: {
      cms: [],
      hosting: [],
      analytics: [],
      marketing: [],
      ecommerce: [],
    },
    detectionMethod: 'pattern-matching',
  }
}
