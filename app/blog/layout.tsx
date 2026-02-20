import { HeroHeader } from "@/components/header"
import FooterSection from "@/components/footer-section"

export default function BlogLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <HeroHeader />
      <main className="flex-1 pt-[72px] lg:pt-[80px]">{children}</main>
      <FooterSection />
    </div>
  )
}
