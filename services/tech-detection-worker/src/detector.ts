/**
 * Tech detection worker: Playwright + pattern matching (same logic as main app).
 * Used when running on Render/Fly; main app calls this service via HTTP.
 */

import { chromium, Browser, Page } from 'playwright'

type Platform =
  | 'Webflow' | 'WordPress' | 'Wix' | 'Framer' | 'Squarespace' | 'Shopify'
  | 'Bubble' | 'Drupal' | 'Joomla' | 'Magento' | 'PrestaShop' | 'WooCommerce'
  | 'BigCommerce' | 'Ghost' | 'Strapi' | 'Contentful' | 'Sanity' | 'Other' | 'Any'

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
    cms?: DetectedTechnology[]
    hosting?: DetectedTechnology[]
    analytics?: DetectedTechnology[]
    marketing?: DetectedTechnology[]
    ecommerce?: DetectedTechnology[]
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

const CATEGORY_MAP: Record<string, keyof typeof DISPLAY_CATEGORIES | keyof typeof HIDDEN_CATEGORIES> = {
  'CMS': 'cms', 'Site builder': 'cms', 'Hosting': 'hosting', 'Analytics': 'analytics',
  'Marketing': 'marketing', 'Ecommerce': 'ecommerce', 'CRM': 'crm',
  'Email marketing': 'emailMarketing', 'Live chat': 'liveChat', 'Forms': 'forms',
  'Booking': 'booking', 'Payments': 'payments', 'Tag managers': 'tagManagers',
}

const PLATFORM_MAP: Record<string, Platform> = {
  'Webflow': 'Webflow', 'WordPress': 'WordPress', 'Wix': 'Wix', 'Framer': 'Framer',
  'Squarespace': 'Squarespace', 'Shopify': 'Shopify', 'Bubble': 'Bubble',
  'Drupal': 'Drupal', 'Joomla': 'Joomla', 'Magento': 'Magento', 'PrestaShop': 'PrestaShop',
  'WooCommerce': 'WooCommerce', 'BigCommerce': 'BigCommerce', 'Ghost': 'Ghost',
  'Strapi': 'Strapi', 'Contentful': 'Contentful', 'Sanity': 'Sanity',
}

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
  { name: 'Shopify', categories: ['Ecommerce', 'CMS'], patterns: { html: [/shopify/i, /cdn\.shopify/i, /shopifycdn/i, /shopifycloud/i], headers: [{ key: 'x-shopify-stage', value: /./ }], scriptSrc: [/cdn\.shopify\.com/i, /shopifycdn\.com/i] }, confidence: 100 },
  { name: 'Webflow', categories: ['CMS', 'Site builder'], patterns: { html: [/webflow\.js/i, /webflow\.css/i, /data-wf-site/i, /made in webflow/i, /powered by webflow/i], scriptSrc: [/webflow\.js/i] }, confidence: 100 },
  { name: 'WordPress', categories: ['CMS'], patterns: { html: [/wp-content/i, /wp-includes/i, /wp-json/i], headers: [{ key: 'x-powered-by', value: /wordpress/i }], meta: [{ name: 'generator', value: /wordpress/i }] }, confidence: 100 },
  { name: 'Wix', categories: ['CMS', 'Site builder'], patterns: { html: [/wix\.com/i, /wixstatic/i, /wix-code/i], scriptSrc: [/wixstatic\.com/i] }, confidence: 100 },
  { name: 'Squarespace', categories: ['CMS', 'Site builder'], patterns: { html: [/squarespace\.com/i, /sqs-/i], scriptSrc: [/squarespace\.com/i] }, confidence: 100 },
  { name: 'Framer', categories: ['CMS', 'Site builder'], patterns: { html: [/framer\.com/i, /framerusercontent/i], scriptSrc: [/framer\.com/i] }, confidence: 100 },
  { name: 'AWS', categories: ['Hosting'], patterns: { headers: [{ key: 'server', value: /amazon/i }, { key: 'x-amz-', value: /./ }] }, confidence: 90 },
  { name: 'Cloudflare', categories: ['Hosting'], patterns: { headers: [{ key: 'server', value: /cloudflare/i }, { key: 'cf-ray', value: /./ }] }, confidence: 100 },
  { name: 'Google Analytics', categories: ['Analytics'], patterns: { scriptSrc: [/google-analytics\.com/i, /googletagmanager\.com/i], js: ['ga', 'gtag', 'dataLayer'] }, confidence: 100 },
  { name: 'Facebook Pixel', categories: ['Analytics', 'Marketing'], patterns: { scriptSrc: [/facebook\.net/i], js: ['fbq'] }, confidence: 100 },
  { name: 'WooCommerce', categories: ['Ecommerce'], patterns: { html: [/woocommerce/i, /wc-/i], scriptSrc: [/woocommerce/i] }, confidence: 100 },
  { name: 'BigCommerce', categories: ['Ecommerce'], patterns: { html: [/bigcommerce/i], scriptSrc: [/cdn\.bigcommerce\.com/i] }, confidence: 100 },
]

function parseDetectionResults(
  detected: Array<{ tech: typeof TECHNOLOGY_PATTERNS[0]; confidence: number }>,
  method: 'pattern-matching' | 'playwright'
): TechnologyDetectionResult {
  const technologies: TechnologyDetectionResult['technologies'] = {
    cms: [], hosting: [], analytics: [], marketing: [], ecommerce: [],
    crm: [], emailMarketing: [], liveChat: [], forms: [], booking: [], payments: [], tagManagers: [],
  }
  let platform: Platform = 'Other'
  let confidence: 'high' | 'medium' | 'low' = 'low'
  let highestConfidence = 0

  for (const { tech, confidence: techConfidence } of detected) {
    if (PLATFORM_MAP[tech.name] && techConfidence > highestConfidence) {
      platform = PLATFORM_MAP[tech.name]
      highestConfidence = techConfidence
    }
    for (const category of tech.categories) {
      const categoryKey = CATEGORY_MAP[category]
      if (categoryKey) {
        const detectedTech: DetectedTechnology = { name: tech.name, category, confidence: techConfidence }
        const key = categoryKey as keyof typeof DISPLAY_CATEGORIES & keyof typeof HIDDEN_CATEGORIES
        if (!technologies[key]) (technologies as any)[key] = []
        ;(technologies as any)[key].push(detectedTech)
      }
    }
  }
  if (highestConfidence >= 90) confidence = 'high'
  else if (highestConfidence >= 50) confidence = 'medium'
  return { platform, confidence, technologies, detectionMethod: method }
}

async function detectWithPatterns(html: string, url: string, headers: Record<string, string>): Promise<TechnologyDetectionResult> {
  const detected: Array<{ tech: typeof TECHNOLOGY_PATTERNS[0]; confidence: number }> = []
  const htmlLower = html.toLowerCase()
  const scriptSrcs: string[] = []
  for (const match of html.matchAll(/<script[^>]*src=["']([^"']+)["']/gi)) scriptSrcs.push(match[1])
  const metaTags: Record<string, string> = {}
  for (const match of html.matchAll(/<meta[^>]*(?:name|property)=["']([^"']+)["'][^>]*content=["']([^"']+)["']/gi)) metaTags[match[1].toLowerCase()] = match[2]

  for (const tech of TECHNOLOGY_PATTERNS) {
    let matches = 0, totalChecks = 0
    if (tech.patterns.html) for (const p of tech.patterns.html) { totalChecks++; if (p.test(htmlLower)) matches++ }
    if (tech.patterns.headers) for (const h of tech.patterns.headers) { totalChecks++; const v = headers[h.key.toLowerCase()]; if (v && h.value.test(v.toLowerCase())) matches++ }
    if (tech.patterns.scriptSrc) for (const p of tech.patterns.scriptSrc) { totalChecks++; if (scriptSrcs.some(src => p.test(src))) matches++ }
    if (tech.patterns.meta) for (const m of tech.patterns.meta) { totalChecks++; const v = metaTags[m.name.toLowerCase()]; if (v && m.value.test(v.toLowerCase())) matches++ }
    if (matches > 0) detected.push({ tech, confidence: totalChecks > 0 ? Math.round((matches / totalChecks) * tech.confidence) : tech.confidence })
  }
  return parseDetectionResults(detected, 'pattern-matching')
}

async function detectWithPlaywright(url: string): Promise<TechnologyDetectionResult | null> {
  let browser: Browser | null = null
  let page: Page | null = null
  try {
    browser = await chromium.launch({ headless: true, timeout: 20000 })
    page = await browser.newPage()
    page.setDefaultNavigationTimeout(12000)
    let navigationSucceeded = false
    try {
      await Promise.race([
        page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Navigation timeout')), 15000)),
      ])
      navigationSucceeded = true
    } catch (e) {
      if (e instanceof Error && e.message === 'Navigation timeout') {
        try { await page.waitForLoadState('domcontentloaded', { timeout: 2000 }).catch(() => {}) } catch { return null }
      } else throw e
    }
    if (navigationSucceeded) await page.waitForTimeout(2000)
    const finalUrl = page.url()
    const html = await page.content()
    const pageHeaders = await page.evaluate(() => {
      const h: Record<string, string> = {}
      document.querySelectorAll('meta').forEach((meta) => {
        const name = meta.getAttribute('name') || meta.getAttribute('property')
        if (name) h[name.toLowerCase()] = meta.getAttribute('content') || ''
      })
      return h
    })
    return detectWithPatterns(html, finalUrl, pageHeaders)
  } catch (err) {
    console.error('[Worker] Playwright error:', err)
    return null
  } finally {
    if (page) await page.close().catch(() => {})
    if (browser) await browser.close().catch(() => {})
  }
}

/** Entry point for the worker: run Playwright detection and return result or fallback. */
export async function runPlaywrightDetection(url: string): Promise<TechnologyDetectionResult> {
  const result = await detectWithPlaywright(url)
  if (result) return result
  return {
    platform: 'Other',
    confidence: 'low',
    technologies: { cms: [], hosting: [], analytics: [], marketing: [], ecommerce: [] },
    detectionMethod: 'pattern-matching',
  }
}
