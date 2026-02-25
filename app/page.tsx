import { redirect } from "next/navigation"
import { createServerClient } from "@/lib/supabase/server"
import { hasActiveSubscription } from "@/lib/subscription/has-active-subscription"
import HeroSection from "@/components/hero-section"

export default async function Home() {
  const supabase = await createServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Redirect authenticated users to find-websites (original behavior)
  if (user) {
    redirect("/find-websites")
  }

  // Show hero section for non-authenticated users
  return (
    <>
      <HeroSection />
      <a
        href="https://fazier.com/launches/seekter.co"
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-4 right-4 z-50"
        aria-label="Featured on Fazier"
      >
        <img
          src="https://fazier.com/api/v1//public/badges/launch_badges.svg?badge_type=featured&theme=light"
          width={250}
          alt="Fazier badge"
        />
      </a>
    </>
  )
}
