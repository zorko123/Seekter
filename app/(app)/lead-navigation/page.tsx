"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Globe, Users } from "lucide-react"
import { TrendingNiches } from "@/components/app/TrendingNiches"

const findWebsitesExamples = [
  {
    title: "Fitness & Gym",
    why: "Almost all have website, many outdated",
  },
  {
    title: "Personal trainer",
    why: "Often Wix / WordPress, solo founders",
  },
  {
    title: "Dental clinic",
    why: "Paid services, conversion-focused websites",
  },
  {
    title: "Physiotherapy clinic",
    why: "Website mandatory, often outdated",
  },
  {
    title: "Real estate agency",
    why: "Clear commercial websites, redesign potential",
  },
  {
    title: "Roofing company",
    why: "Local SEO sites, poor UX, WordPress-heavy",
  },
  {
    title: "Construction company",
    why: "Strong business intent",
  },
  {
    title: "Interior design studio",
    why: "Visual businesses, often Webflow / Squarespace",
  },
  {
    title: "Architecture studio",
    why: "Portfolio sites, often outdated",
  },
  {
    title: "Landscaping company",
    why: "Small teams, bad websites, good cold outreach",
  },
  {
    title: "Yoga/Pilates studio",
    why: "Usually small business websites, high success rate",
  },
  {
    title: "Hair salon",
    why: "Booking sites, redesign opportunities",
  },
  {
    title: "Barbershop",
    why: "Filters out cheap listings",
  },
  {
    title: "Marketing agency",
    why: "In need for website designers, partnership potential",
  },
  {
    title: "Design studio",
    why: "Often outdated portfolios",
  },
  {
    title: "Branding agency",
    why: "Care about design, upgrade willing",
  },
  {
    title: "Cosmetic clinic",
    why: "High ROI services",
  },
  {
    title: "Law firm",
    why: "WordPress-heavy, old design",
  },
  {
    title: "Accounting firm",
    why: "WordPress-heavy, bad UI/UX",
  },
  {
    title: "Event planner",
    why: "Portfolio websites, poor UX",
  },
  {
    title: "Car dealership",
    why: "Old tech, many WordPress",
  },
  {
    title: "Auto detailing",
    why: "Local business, simple websites",
  },
  {
    title: "Coworking space",
    why: "Usually Webflow / Squarespace",
  },
  {
    title: "Cafe",
    why: "Brand-focused, redesign potential",
  },
]

const findClientsExamples = [
  {
    title: "Restaurant",
    why: "Many rely only on Maps + Instagram",
  },
  {
    title: "Cafe",
    why: "Social-only presence common",
  },
  {
    title: "Food trucks",
    why: "Almost never have websites",
  },
  {
    title: "Bakery",
    why: "Offline-first businesses",
  },
  {
    title: "Nail salon",
    why: "Instagram-only businesses",
  },
  {
    title: "Hair salon",
    why: "No website, phone only",
  },
  {
    title: "Barbershop",
    why: "Many no website",
  },
  {
    title: "Cleaning services",
    why: "Phone-based businesses",
  },
  {
    title: "Handyman services",
    why: "No digital presence",
  },
  {
    title: "Plumber",
    why: "Often Maps-only",
  },
  {
    title: "Electrician",
    why: "No online presence",
  },
  {
    title: "Locksmith",
    why: "Phone-first businesses",
  },
  {
    title: "Auto repair shop",
    why: "Website often missing",
  },
  {
    title: "Tire shop",
    why: "Offline-first mostly",
  },
  {
    title: "Personal trainer",
    why: "Instagram-only",
  },
  {
    title: "Yoga instructor",
    why: "No website",
  },
  {
    title: "Tutors",
    why: "Often no site, WhatsApp only",
  },
  {
    title: "Language tutor",
    why: "Often outdated or missing site",
  },
  {
    title: "Photographer",
    why: "Socials-only presence",
  },
  {
    title: "Videographer",
    why: "Mostly Instagram-only presence",
  },
  {
    title: "Event decorator",
    why: "Offline + Instagram",
  },
  {
    title: "Wedding planner",
    why: "Many rely on social only",
  },
  {
    title: "Daycare center",
    why: "Often missing websites",
  },
  {
    title: "Pet grooming",
    why: "Phone-only businesses",
  },
  {
    title: "Massage therapist",
    why: "No website, booking via phone",
  },
  {
    title: "Beauty therapist",
    why: "Instagram-only",
  },
  {
    title: "Home service",
    why: "No digital presence",
  },
]

export default function LeadNavigationPage() {
  const [activeTab, setActiveTab] = useState("websites")

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Lead Navigation</h1>
        <p className="text-muted-foreground">
          Explore lead examples and best practices for finding websites and clients
        </p>
      </div>
      <TrendingNiches />
      <Card>
        <CardHeader>
          <CardTitle>Lead Examples</CardTitle>
          <CardDescription>
            Explore proven lead categories and understand why they work for your business
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="websites" className="flex items-center gap-2">
                <Globe className="h-4 w-4" />
                Find Websites
              </TabsTrigger>
              <TabsTrigger value="clients" className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                Find Clients
              </TabsTrigger>
            </TabsList>
            <TabsContent value="websites" className="mt-6">
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {findWebsitesExamples.map((example, index) => (
                  <Card key={index} className="hover:shadow-md transition-shadow">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg">{example.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <Badge variant="secondary" className="text-xs">
                          Hook
                        </Badge>
                        <p className="text-sm text-muted-foreground">{example.why}</p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>
            <TabsContent value="clients" className="mt-6">
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {findClientsExamples.map((example, index) => (
                  <Card key={index} className="hover:shadow-md transition-shadow">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg">{example.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <Badge variant="secondary" className="text-xs">
                          Hook
                        </Badge>
                        <p className="text-sm text-muted-foreground">{example.why}</p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}

