import type { Metadata } from "next";
import { Suspense } from "react";
import { Nunito_Sans } from "next/font/google";
import { GoogleAnalytics as NextGoogleAnalytics } from "@next/third-parties/google";
import "./globals.css";
import { Toaster } from "sonner";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/components/theme-provider";
import { SWRProvider } from "@/lib/swr/config";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { PostHogProvider } from "@/components/analytics/PostHogProvider";

const nunitoSans = Nunito_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://seekter.com");

/** JSON-LD for AI/search visibility: SoftwareApplication + Product with offers */
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      "@id": `${siteUrl}/#software`,
      name: "Seekter",
      applicationCategory: "BusinessApplication",
      description: "AI-powered lead discovery and opportunity intelligence. Find high-intent clients by niche and location, score leads with AI, track outreach, and unlock new ways to monetize demand.",
      operatingSystem: "Web",
      url: siteUrl,
      offers: {
        "@type": "Offer",
        price: "29.99",
        priceCurrency: "USD",
        description: "Starter plan from $29.99/month",
      },
    },
    {
      "@type": "Product",
      "@id": `${siteUrl}/#product`,
      name: "Seekter",
      description: "Lead discovery and opportunity intelligence for freelancers, agencies, and consultants. Find filtered website and client leads, AI scoring, outreach tracking.",
      brand: { "@type": "Brand", name: "Seekter" },
      offers: {
        "@type": "AggregateOffer",
        lowPrice: "29.99",
        highPrice: "99.99",
        priceCurrency: "USD",
        offerCount: "3",
      },
    },
    {
      "@type": "FAQPage",
      "@id": `${siteUrl}/#faq`,
      mainEntity: [
        {
          "@type": "Question",
          name: "What is Seekter?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Seekter is an AI-powered lead discovery and opportunity intelligence platform. It helps freelancers, agencies, and consultants find high-intent clients by niche and location, with AI scoring and outreach tracking.",
          },
        },
        {
          "@type": "Question",
          name: "Who is Seekter for?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Seekter is for freelancers, agencies, consultants, and service providers who need to find new clients and qualified leads without cold lists or guesswork.",
          },
        },
        {
          "@type": "Question",
          name: "How much does Seekter cost?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Seekter offers Early Adopter ($10.99/month), Starter, Growth, and Business plans. See the pricing page for full details.",
          },
        },
      ],
    },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Seekter - Lead Discovery & Opportunity Intelligence",
    template: "%s | Seekter",
  },
  description:
    "Find high-intent clients by niche and location, score leads with AI, track outreach, and unlock new ways to monetize demand.",
  keywords: [
    "lead generation",
    "find clients",
    "business leads",
    "website leads",
    "client discovery",
    "B2B leads",
    "opportunity intelligence",
    "outreach tracker",
    "AI lead insights",
  ],
  authors: [{ name: "Seekter", url: siteUrl }],
  creator: "Seekter",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "Seekter",
    title: "Seekter - Lead Discovery & Opportunity Intelligence",
    description:
      "Find high-intent clients by niche and location, score leads with AI, track outreach, and unlock new ways to monetize demand.",
    images: [
      {
        url: "/seekter-og.webp",
        width: 1200,
        height: 630,
        alt: "Seekter - Lead Discovery & Opportunity Intelligence",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Seekter - Lead Discovery & Opportunity Intelligence",
    description:
      "Find high-intent clients by niche and location, score leads with AI, track outreach, and unlock new ways to monetize demand.",
    images: ["/seekter-og.webp"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/seekter-favicon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/seekter-favicon.png" type="image/png" sizes="32x32" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function(w,d,e,u,f,l,n){w[f]=w[f]||function(){(w[f].q=w[f].q||[])
              .push(arguments);},l=d.createElement(e),l.async=1,l.src=u,
              n=d.getElementsByTagName(e)[0],n.parentNode.insertBefore(l,n);})
              (window,document,'script','https://assets.mailerlite.com/js/universal.js','ml');
              ml('account', '2028303');
            `,
          }}
        />
      </head>
      <body
        className={`${nunitoSans.variable} antialiased`}
      >
        {gaId && <NextGoogleAnalytics gaId={gaId} />}
        <Suspense fallback={null}>
          <PostHogProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="system"
              enableSystem
              disableTransitionOnChange
            >
            <SWRProvider>
              <AuthProvider>
                {gaId && (
                  <Suspense fallback={null}>
                    <GoogleAnalytics gaId={gaId} />
                  </Suspense>
                )}
                <ScrollToHash />
                {children}
                <Toaster />
              </AuthProvider>
            </SWRProvider>
          </ThemeProvider>
          </PostHogProvider>
        </Suspense>
      </body>
    </html>
  );
}
