# Seekter - Waitlist Landing Page

AI-powered lead discovery platform - waitlist landing page.

## Setup

### Environment Variables

Create a `.env.local` file in the root directory with the following:

```env
NEXT_PUBLIC_SUPABASE_URL=https://gyxrimynoaffemanewdj.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5eHJpbXlub2FmZmVtYW5ld2RqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcwNDM3NjIsImV4cCI6MjA4MjYxOTc2Mn0.Zcz6-UaCoPNaogm2Abw4ZMb0iMyiU4i9jSPYiV1HX5k
NEXT_PUBLIC_MAILERLITE_ACCOUNT_ID=your_account_id
NEXT_PUBLIC_MAILERLITE_FORM_ID=your_form_id
```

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
