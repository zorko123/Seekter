"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const defaultHeading = "Want early access to the next Opportunity Run?"
const defaultSubtext = "Subscribers get access first."

interface OpportunityRunFormProps {
  heading?: string
  subtext?: string
}

export function OpportunityRunForm({ heading = defaultHeading, subtext = defaultSubtext }: OpportunityRunFormProps) {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!email?.trim()) {
      setError("Email is required.")
      return
    }
    setLoading(true)
    try {
      const res = await fetch("/api/mailerlite/opportunity-run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setSuccess(true)
        setName("")
        setEmail("")
      } else {
        setError(data.error || "Something went wrong. Please try again.")
      }
    } catch {
      setError("Something went wrong. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <p className="text-lg font-medium text-foreground text-center">
        You&apos;re on the list. We&apos;ll notify you when the next run is live.
      </p>
    )
  }

  return (
    <div className="flex w-full flex-col gap-8 md:flex-row md:items-center md:justify-between md:gap-12">
      <div className="min-w-0 max-w-sm flex-1 text-center md:flex md:flex-col md:justify-center md:text-left">
        <h3 className="text-xl font-semibold text-foreground md:text-2xl">{heading}</h3>
        <p className="mt-2 text-base text-muted-foreground md:text-lg">{subtext}</p>
      </div>
      <form onSubmit={handleSubmit} className="w-full min-w-0 space-y-4 md:w-80 md:shrink-0">
        <div>
          <Label htmlFor="opp-run-name">Name</Label>
          <Input
            id="opp-run-name"
            type="text"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full"
          />
        </div>
        <div>
          <Label htmlFor="opp-run-email">Email</Label>
          <Input
            id="opp-run-email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full"
            required
          />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Joining..." : "Join the list"}
        </Button>
      </form>
    </div>
  )
}
