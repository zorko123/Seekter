# Seekter - Waitlist Landing Page

AI-powered lead discovery platform - waitlist landing page.

## Setup

### Environment Variables

Create a `.env.local` file in the root directory with the following:

```env
NEXT_PUBLIC_SUPABASE_URL=https://gyxrimynoaffemanewdj.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
NEXT_PUBLIC_MAILERLITE_ACCOUNT_ID=your_account_id
NEXT_PUBLIC_MAILERLITE_FORM_ID=your_form_id
```

**Early Adopter plan (optional):**

- `NEXT_PUBLIC_EARLY_ADOPTER_SIGNUPS_OPEN` — Set to `"false"` to hide the Early Adopter plan from pricing and block new signups/change-plan to Early Adopter. Omit or set to `"true"` to allow it.
- `DODO_PRODUCT_EARLY_ADOPTER_MONTHLY` — Dodo product ID for $10.99/month Early Adopter (create the product in Dodo and set this).
- `DODO_PRODUCT_EARLY_ADOPTER_YEARLY` — Dodo product ID for $109.99/year Early Adopter (create the product in Dodo and set this).

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

### Build

```bash
npm run build
npm start
```

## Features

- **Waitlist Signup**: MailerLite integration for collecting email subscriptions
- **Responsive Design**: Mobile-first design with beautiful animations
- **Theme Support**: Dark and light mode

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **UI**: shadcn/ui + Tailwind CSS
- **Email**: MailerLite
- **Language**: TypeScript

## Deployment

This app is configured for deployment on Vercel. All routes except the home page (`/`) are blocked and redirect to the home page.
