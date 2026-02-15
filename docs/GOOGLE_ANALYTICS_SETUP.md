# Google Analytics 4 Setup Guide

This guide will help you set up Google Analytics 4 (GA4) for the Seekter application.

## Prerequisites

1. A Google account
2. Access to Google Cloud Console
3. A GA4 property created in Google Analytics

## Step 1: Create a GA4 Property

1. Go to [Google Analytics](https://analytics.google.com/)
2. Click "Admin" (gear icon) in the bottom left
3. In the "Property" column, click "Create Property"
4. Follow the setup wizard to create your GA4 property
5. Note your **Measurement ID** (format: `G-XXXXXXXXXX`)

## Step 2: Set Up Service Account for Data API

To fetch analytics data in the admin dashboard, you need to set up a service account:

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Select your project (or create a new one)
3. Go to "APIs & Services" → "Library"
4. Search for "Google Analytics Data API" and enable it
5. Go to "APIs & Services" → "Credentials"
6. Click "Create Credentials" → "Service Account"
7. Fill in the service account details and click "Create"
8. Grant the service account the "Viewer" role (or create a custom role with Analytics Data API access)
9. Click "Done"
10. Click on the service account you just created
11. Go to the "Keys" tab
12. Click "Add Key" → "Create new key"
13. Select "JSON" format
14. Download the JSON key file

## Step 3: Grant Service Account Access to GA4

1. Go back to [Google Analytics](https://analytics.google.com/)
2. Click "Admin" (gear icon)
3. In the "Property" column, click "Property Access Management"
4. Click the "+" button
5. Add the service account email (from the JSON file, field: `client_email`)
6. Grant "Viewer" permissions
7. Click "Add"

## Step 4: Get Your Property ID

1. In Google Analytics, go to "Admin"
2. In the "Property" column, click "Property Settings"
3. Find your **Property ID** (numeric, e.g., `123456789`)
4. Copy this ID

## Step 5: Add Environment Variables

Add the following to your `.env.local` file:

```env
# Google Analytics 4 - Client-side tracking (Measurement ID)
NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX

# Google Analytics 4 - Server-side API access
GOOGLE_ANALYTICS_PROPERTY_ID=123456789
GOOGLE_ANALYTICS_CLIENT_EMAIL=your-service-account@project-id.iam.gserviceaccount.com
GOOGLE_ANALYTICS_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYour private key here\n-----END PRIVATE KEY-----\n"
```

### Getting the Private Key

1. Open the JSON key file you downloaded in Step 2
2. Copy the `private_key` value (it's a long string with `\n` characters)
3. Paste it into `.env.local` as `GOOGLE_ANALYTICS_PRIVATE_KEY`
4. Make sure to keep the quotes and `\n` characters

**Important:** The private key should be on a single line in your `.env.local` file, with `\n` representing newlines.

## Step 6: Verify Setup

1. Restart your development server
2. Visit your application in a browser
3. Open browser DevTools → Network tab
4. Look for requests to `google-analytics.com` or `googletagmanager.com`
5. Check the admin dashboard at `/backend` → "Analytics" tab
6. You should see real analytics data (may take a few minutes to populate)

## Troubleshooting

### "Google Analytics not configured" error

- Check that all environment variables are set correctly
- Verify the service account has access to your GA4 property
- Ensure the Google Analytics Data API is enabled in Google Cloud Console

### No data showing

- GA4 data can take 24-48 hours to appear
- Make sure you've visited your site and generated some traffic
- Check that the Measurement ID is correct
- Verify the Property ID matches your GA4 property

### Private key format issues

- The private key must include the `-----BEGIN PRIVATE KEY-----` and `-----END PRIVATE KEY-----` markers
- Use `\n` to represent newlines in the `.env.local` file
- Keep the entire key on a single line

## What's Tracked

The integration tracks:

- **Page views** - Automatically tracked on all pages
- **User sessions** - Tracked via GA4
- **Traffic sources** - Referrers are tracked
- **User engagement** - Session duration, page views per session

## Admin Dashboard Metrics

The Analytics tab in the admin dashboard shows:

- **Total Visitors** - Total users in the selected period
- **Daily Active Users** - Users active in the selected period
- **Total Clicks** - Total page views
- **Avg. Session** - Average session duration
- **Referrers** - Top traffic sources
- **Top Affiliate Codes** - From your payments database
