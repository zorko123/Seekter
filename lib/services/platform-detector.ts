/**
 * Platform Detection Service
 * 
 * Comprehensive platform/CMS detection for websites.
 * Detects no-code, low-code, and traditional CMS platforms.
 */

import type { Platform } from "@/lib/seekter/types"

export interface PlatformDetectionResult {
  platform: Platform
  confidence: "high" | "medium" | "low"
  indicators: string[]
}

/**
 * Detect the platform/CMS used by a website
 */
export function detectPlatform(html: string, url: string, headers?: Record<string, string>): PlatformDetectionResult {
  const indicators: string[] = []
  let confidence: "high" | "medium" | "low" = "low"
  
  // Normalize HTML and URL for checking
  const htmlLower = html.toLowerCase()
  const urlLower = url.toLowerCase()
  
  // First check: If URL is a social media platform, forum, or government site, return "Other" immediately
  // Don't try to detect platform on these URLs
  const excludedDomains = [
    "facebook.com", "fb.com", "instagram.com", "instagr.am",
    "twitter.com", "x.com", "linkedin.com", "youtube.com", "youtu.be",
    "tiktok.com", "pinterest.com", "pin.it",
    "reddit.com", "redd.it",
    ".gov", ".gov.uk", ".edu", ".ac.uk", ".mil"
  ]
  
  if (excludedDomains.some(domain => urlLower.includes(domain))) {
    return { platform: "Other", confidence: "high", indicators: ["excluded-url"] }
  }
  
  // Check server headers for platform indicators
  const serverHeader = headers?.["server"]?.toLowerCase() || headers?.["x-powered-by"]?.toLowerCase() || ""
  
  // WordPress detection
  if (
    /wp-content|wp-includes|wp-json|wordpress/i.test(html) ||
    /wp-content|wp-includes/.test(url) ||
    serverHeader.includes("wordpress")
  ) {
    indicators.push("wp-content", "wp-includes")
    return { platform: "WordPress", confidence: "high", indicators }
  }
  
  // Shopify detection (check BEFORE Webflow - e-commerce platforms are more specific)
  if (
    /shopify|cdn\.shopify|shopifycdn|shopifycloud|myshopify\.com|shopify\.com/i.test(html) ||
    urlLower.includes("myshopify.com") ||
    serverHeader.includes("shopify") ||
    html.includes("Shopify") ||
    /shopifycdn\.com|shopifycloud\.com/i.test(html) ||
    /cdn\.shopify\.com/i.test(html)
  ) {
    indicators.push("shopify")
    return { platform: "Shopify", confidence: "high", indicators }
  }
  
  // Webflow detection (more specific patterns to avoid false positives)
  if (
    /webflow\.io|webflow\.com|\.webflow/i.test(html) ||
    urlLower.includes("webflow.io") ||
    /\.webflow\.com/.test(urlLower) ||
    (html.includes("webflow.com") && !html.includes("shopify")) ||
    (/w-nav|w-dyn|w-embed/i.test(html) && html.includes("webflow"))
  ) {
    indicators.push("webflow", "wf-")
    return { platform: "Webflow", confidence: "high", indicators }
  }
  
  // Wix detection
  if (
    /wix\.com|wixstatic|wix-code|wixsite/i.test(html) ||
    urlLower.includes("wixsite.com") ||
    urlLower.includes("wix.com")
  ) {
    indicators.push("wix", "wixstatic")
    return { platform: "Wix", confidence: "high", indicators }
  }
  
  // Framer detection
  if (
    /framer\.com|framerusercontent|framer\.io/i.test(html) ||
    urlLower.includes("framer.com") ||
    urlLower.includes("framer.website")
  ) {
    indicators.push("framer")
    return { platform: "Framer", confidence: "high", indicators }
  }
  
  // Squarespace detection
  if (
    /squarespace\.com|sqs-|squarespace/i.test(html) ||
    urlLower.includes("squarespace.com") ||
    html.includes("Squarespace")
  ) {
    indicators.push("squarespace")
    return { platform: "Squarespace", confidence: "high", indicators }
  }
  
  // Bubble detection
  if (
    /bubble\.io|bubbleapps|bubble\.io/i.test(html) ||
    urlLower.includes("bubble.io") ||
    html.includes("bubbleapps.io")
  ) {
    indicators.push("bubble")
    return { platform: "Bubble", confidence: "high", indicators }
  }
  
  // Adalo detection
  if (
    /adalo\.com|adaloapp/i.test(html) ||
    urlLower.includes("adalo.com") ||
    html.includes("adaloapp.com")
  ) {
    indicators.push("adalo")
    return { platform: "Adalo", confidence: "high", indicators }
  }
  
  // Glide detection
  if (
    /glide\.app|glideapps/i.test(html) ||
    urlLower.includes("glide.app") ||
    urlLower.includes("glideapps.io")
  ) {
    indicators.push("glide")
    return { platform: "Glide", confidence: "high", indicators }
  }
  
  // Softr detection
  if (
    /softr\.io|softr\.ai/i.test(html) ||
    urlLower.includes("softr.io") ||
    urlLower.includes("softr.website")
  ) {
    indicators.push("softr")
    return { platform: "Softr", confidence: "high", indicators }
  }
  
  // Carrd detection
  if (
    /carrd\.co|carrd/i.test(html) ||
    urlLower.includes("carrd.co")
  ) {
    indicators.push("carrd")
    return { platform: "Carrd", confidence: "high", indicators }
  }
  
  // Notion detection
  if (
    /notion\.so|notion/i.test(html) ||
    urlLower.includes("notion.so") ||
    html.includes("notion-static.com")
  ) {
    indicators.push("notion")
    return { platform: "Notion", confidence: "high", indicators }
  }
  
  // Airtable detection
  if (
    /airtable\.com|airtable/i.test(html) ||
    urlLower.includes("airtable.com")
  ) {
    indicators.push("airtable")
    return { platform: "Airtable", confidence: "high", indicators }
  }
  
  // Zapier detection (usually in integrations)
  if (
    /zapier\.com|zapier/i.test(html) ||
    html.includes("zapier.com")
  ) {
    indicators.push("zapier")
    return { platform: "Zapier", confidence: "medium", indicators }
  }
  
  // Make (Integromat) detection
  if (
    /make\.com|integromat/i.test(html) ||
    urlLower.includes("make.com")
  ) {
    indicators.push("make")
    return { platform: "Make", confidence: "medium", indicators }
  }
  
  // Drupal detection
  if (
    /drupal|sites\/all|modules\/system/i.test(html) ||
    serverHeader.includes("drupal")
  ) {
    indicators.push("drupal")
    return { platform: "Drupal", confidence: "high", indicators }
  }
  
  // Joomla detection
  if (
    /joomla|components\/com_|administrator\/index\.php/i.test(html) ||
    serverHeader.includes("joomla")
  ) {
    indicators.push("joomla")
    return { platform: "Joomla", confidence: "high", indicators }
  }
  
  // Magento detection
  if (
    /magento|mage\/|static\/version/i.test(html) ||
    serverHeader.includes("magento")
  ) {
    indicators.push("magento")
    return { platform: "Magento", confidence: "high", indicators }
  }
  
  // PrestaShop detection
  if (
    /prestashop|prestashop\.com/i.test(html) ||
    html.includes("prestashop")
  ) {
    indicators.push("prestashop")
    return { platform: "PrestaShop", confidence: "high", indicators }
  }
  
  // WooCommerce detection (usually runs on WordPress)
  if (
    /woocommerce|wc-|woocommerce/i.test(html) ||
    html.includes("woocommerce")
  ) {
    indicators.push("woocommerce")
    // WooCommerce is usually on WordPress, but can be standalone
    return { platform: "WooCommerce", confidence: "medium", indicators }
  }
  
  // BigCommerce detection
  if (
    /bigcommerce|cdn\.bigcommerce/i.test(html) ||
    urlLower.includes("mybigcommerce.com")
  ) {
    indicators.push("bigcommerce")
    return { platform: "BigCommerce", confidence: "high", indicators }
  }
  
  // Ghost detection
  if (
    /ghost|ghost\.org|@tryghost/i.test(html) ||
    serverHeader.includes("ghost")
  ) {
    indicators.push("ghost")
    return { platform: "Ghost", confidence: "high", indicators }
  }
  
  // Strapi detection
  if (
    /strapi|strapi\.io/i.test(html) ||
    urlLower.includes("strapi.io")
  ) {
    indicators.push("strapi")
    return { platform: "Strapi", confidence: "high", indicators }
  }
  
  // Contentful detection
  if (
    /contentful|contentful\.com/i.test(html) ||
    html.includes("contentful.com")
  ) {
    indicators.push("contentful")
    return { platform: "Contentful", confidence: "high", indicators }
  }
  
  // Sanity detection
  if (
    /sanity\.io|sanity-cms/i.test(html) ||
    urlLower.includes("sanity.io")
  ) {
    indicators.push("sanity")
    return { platform: "Sanity", confidence: "high", indicators }
  }
  
  // If no platform detected, return Other
  return { platform: "Other", confidence: "low", indicators: [] }
}

/**
 * Detect platform from URL only (faster, less accurate)
 */
export function detectPlatformFromUrl(url: string): Platform {
  const urlLower = url.toLowerCase()
  
  const platformPatterns: Array<[Platform, string[]]> = [
    ["Webflow", ["webflow.io", "webflow.com"]],
    ["Wix", ["wixsite.com", "wix.com"]],
    ["Framer", ["framer.com", "framer.website"]],
    ["Squarespace", ["squarespace.com"]],
    ["Shopify", ["myshopify.com"]],
    ["Bubble", ["bubble.io"]],
    ["Adalo", ["adalo.com"]],
    ["Glide", ["glide.app", "glideapps.io"]],
    ["Softr", ["softr.io", "softr.website"]],
    ["Carrd", ["carrd.co"]],
    ["Notion", ["notion.so"]],
    ["Airtable", ["airtable.com"]],
    ["Make", ["make.com"]],
    ["BigCommerce", ["mybigcommerce.com"]],
    ["Strapi", ["strapi.io"]],
    ["Contentful", ["contentful.com"]],
    ["Sanity", ["sanity.io"]],
  ]
  
  for (const [platform, patterns] of platformPatterns) {
    if (patterns.some(pattern => urlLower.includes(pattern))) {
      return platform
    }
  }
  
  return "Other"
}

/**
 * Get all supported platforms
 */
export function getSupportedPlatforms(): Platform[] {
  return [
    "Webflow",
    "WordPress",
    "Wix",
    "Framer",
    "Squarespace",
    "Shopify",
    "Bubble",
    "Adalo",
    "Glide",
    "Softr",
    "Carrd",
    "Notion",
    "Airtable",
    "Zapier",
    "Make",
    "Drupal",
    "Joomla",
    "Magento",
    "PrestaShop",
    "WooCommerce",
    "BigCommerce",
    "Ghost",
    "Strapi",
    "Contentful",
    "Sanity",
    "Other",
  ]
}

