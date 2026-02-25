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
  return <HeroSection />
}
