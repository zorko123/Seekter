import Link from "next/link"
import { HeroHeader } from "@/components/header"
import FooterSection from "@/components/footer-section"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

const faqs: { question: string; answer: string }[] = [
  {
    question: "What is Seekter?",
    answer:
      "Seekter is an AI-powered lead discovery and opportunity intelligence platform. It helps freelancers, agencies, and consultants find high-intent clients by niche and location, score leads with AI, and track outreach—so you spend time on leads that are actually worth your time.",
  },
  {
    question: "Who is Seekter for?",
    answer:
      "Seekter is for freelancers, agencies, consultants, and service providers who need to find new clients without cold lists or guesswork. If you sell web design, development, marketing, or other B2B services and want filtered, scored leads by city and niche, Seekter is built for you.",
  },
  {
    question: "How does Seekter find leads?",
    answer:
      "Seekter has two search modes: Find Websites (searches the web by niche and city, then scores and filters sites) and Find Clients (searches local businesses by niche and location). Both use AI to filter out poor fits and score leads so you see the most promising opportunities first.",
  },
  {
    question: "What does AI scoring do?",
    answer:
      "Each lead gets a confidence score and an AI check. The AI filters out non-client types (e.g. government, schools, large chains where relevant) and describes what the business is. You can see why a lead was accepted or rejected and focus on the ones that match your ideal client.",
  },
  {
    question: "What are red flags on website leads?",
    answer:
      "For website leads, Seekter can flag things like “agency footer” (site credits a design agency—may be harder to convert) and “outdated” (e.g. old copyright year). These are signals to help you prioritize; the lead is still shown, with a small score adjustment.",
  },
  {
    question: "How much does Seekter cost?",
    answer:
      "Seekter offers an Early Adopter plan at $10.99/month or $109.99/year (limited time), plus Starter ($29.99/month), Growth ($59.99/month), and Business ($99.99/month). Limits on website leads, client leads, and AI insights increase with each plan. Yearly billing is available with a discount.",
  },
  {
    question: "How can I try Seekter?",
    answer:
      "The Early Adopter plan ($10.99/month or $109.99/year) is our entry tier with lower limits so you can try the app at a low cost. You can upgrade to Starter, Growth, or Business anytime for more leads and features.",
  },
  {
    question: "What is the difference between Find Websites and Find Clients?",
    answer:
      "Find Websites searches the web for businesses with sites matching your niche and city, then fetches and scores those sites. Find Clients searches local businesses by niche and location and returns businesses with contact info. Both save leads to your account and count toward your plan limits.",
  },
  {
    question: "Can I load more leads from the same search?",
    answer:
      "Yes. After a search finishes, if more results are available you’ll see a “Load more” button. Each click uses one scan and adds the next page of results (no duplicates). It uses your normal scan and lead limits.",
  },
  {
    question: "What is the outreach tracker?",
    answer:
      "The outreach tracker lets you log how you contacted a lead (email, phone, socials, etc.) and update status (contacted, replied, closed, lost). It helps you see which leads you’ve reached out to and how far they’ve gone.",
  },
  {
    question: "What are AI insights?",
    answer:
      "AI insights are short, AI-generated notes about a lead—e.g. positioning angles or talking points based on their business. You get a limited number per month depending on your plan. They’re meant to speed up research before outreach.",
  },
  {
    question: "What is Lead Navigation and the trending niche signals?",
    answer:
      "Lead Navigation is where you can explore leads by trending niches and demand signals. Seekter surfaces which niches are hot so you can see where demand is forming and run searches in those areas. It helps you focus on opportunities that are trending rather than guessing.",
  },
  {
    question: "What is the Monetization Hub?",
    answer:
      "The Monetization Hub suggests non-obvious ways to monetize demand—from partnerships and productized offers to other ways to turn leads into revenue. It’s designed to help you think beyond one-off projects and see how to scale with the demand you’re discovering.",
  },
  {
    question: "Can I use Seekter for any niche or city?",
    answer:
      "Yes. You choose a niche (e.g. “restaurants”, “dental offices”, “gyms”) and a city (or region). Seekter finds businesses that match. The same niche and city can be run again; “Load more” then gives you the next page of results so you can keep finding new leads.",
  },
  {
    question: "How do I cancel or change my plan?",
    answer:
      "You can manage your subscription (cancel, change plan, update payment) from your account settings. If you cancel, access continues until the end of your current billing period. For plan changes, your new limits and billing apply as of the next cycle (or immediately for upgrades, depending on configuration).",
  },
  {
    question: "Where can I get help or contact support?",
    answer:
      "You can reach us via the Contact page on the website. Paid plans include email support; we'll get back to you as soon as we can.",
  },
]

/** FAQPage JSON-LD for this page (matches the FAQs above) */
function faqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  }
}

export const metadata = {
  title: "FAQ",
  description:
    "Frequently asked questions about Seekter: lead discovery, AI scoring, Find Websites vs Find Clients, pricing, and how to get new clients.",
}

export default function FaqPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd()) }}
      />
      <HeroHeader />
      <main className="min-h-screen bg-background pt-28 pb-16 md:pt-32">
        <div className="mx-auto max-w-3xl px-6">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
            Frequently asked questions
          </h1>
          <p className="mt-2 text-muted-foreground">
            What Seekter is, how it works, and how it can help you find new clients.
          </p>

          <Accordion type="single" collapsible className="mt-10 w-full">
            {faqs.map((faq, i) => (
              <AccordionItem key={i} value={`faq-${i}`}>
                <AccordionTrigger className="text-left">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  {i === faqs.length - 1 ? (
                    <>
                      You can reach us via the{" "}
                      <Link href="/contact-us" className="text-primary hover:underline">
                        Contact page
                      </Link>{" "}
                      on the website. Paid plans include email support; we&apos;ll get back to you as soon as we can.
                    </>
                  ) : (
                    faq.answer
                  )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </main>
      <FooterSection />
    </>
  )
}
