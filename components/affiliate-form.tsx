'use client'

import { useState, useRef } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Turnstile, useShowTurnstile, type TurnstileRefInstance } from '@/components/ui/turnstile'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const PRIMARY_CHANNEL_OPTIONS = [
  { value: 'website', label: 'Website / Blog' },
  { value: 'twitter', label: 'Twitter / X' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'other', label: 'Other' },
] as const

export default function AffiliateForm() {
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [primaryChannel, setPrimaryChannel] = useState<string>('')
  const [agreedTerms, setAgreedTerms] = useState(false)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const turnstileRef = useRef<TurnstileRefInstance>(null)
  const showTurnstile = useShowTurnstile()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    if (!agreedTerms) {
      setError('You must agree to the Affiliate Terms and Conditions.')
      return
    }
    if (showTurnstile && !captchaToken) {
      setError('Please complete the verification below.')
      return
    }
    setLoading(true)

    const form = e.currentTarget
    const formData = new FormData(form)

    const res = await fetch('/api/affiliate/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: formData.get('name'),
        email: formData.get('email'),
        phone: formData.get('phone') || '',
        website_url: formData.get('website_url') || '',
        social_profiles: formData.get('social_profiles') || '',
        primary_channel: primaryChannel || formData.get('primary_channel') || '',
        audience_size: formData.get('audience_size') || '',
        niche: formData.get('niche') || '',
        marketing_approach: formData.get('marketing_approach') || '',
        commission_payout_percent: formData.get('commission_payout_percent') || '',
        agreed_terms: agreedTerms,
        captchaToken,
      }),
    })

    const data = await res.json().catch(() => ({}))
    setLoading(false)
    turnstileRef.current?.reset()
    setCaptchaToken(null)

    if (res.ok) {
      setSuccess(true)
      form.reset()
      setPrimaryChannel('')
      setAgreedTerms(false)
    } else {
      setError(data.error || 'Something went wrong. Please try again.')
    }
  }

  if (success) {
    return (
      <p className="text-muted-foreground text-xl font-medium md:text-2xl">
        Thanks for applying! We&apos;ll review your application and get back to you soon.
      </p>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-lg space-y-8">
      {/* Contact Info */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Contact Info</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="aff-name">Name</Label>
            <Input
              id="aff-name"
              name="name"
              placeholder="Your name"
              required
              disabled={loading}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="aff-email">Email</Label>
            <Input
              id="aff-email"
              name="email"
              type="email"
              placeholder="you@example.com"
              required
              disabled={loading}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="aff-phone">Phone Number</Label>
          <Input
            id="aff-phone"
            name="phone"
            type="tel"
            placeholder="+1 234 567 8900"
            disabled={loading}
          />
        </div>
      </div>

      {/* Promotion Info */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Promotion Info</h2>
        <div className="space-y-2">
          <Label htmlFor="aff-website">Website / Blog URL</Label>
          <Input
            id="aff-website"
            name="website_url"
            type="url"
            placeholder="https://..."
            disabled={loading}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="aff-social">Social Media Profiles</Label>
          <Textarea
            id="aff-social"
            name="social_profiles"
            placeholder="e.g. Twitter: @handle, Instagram: @handle, LinkedIn: linkedin.com/in/..."
            rows={3}
            disabled={loading}
            className="resize-y"
          />
          <p className="text-left text-muted-foreground text-xs">
            List platforms and handles (Twitter, Instagram, TikTok, LinkedIn, YouTube, etc.)
          </p>
        </div>
        <div className="space-y-2">
          <Label>Primary Channel</Label>
          <Select
            value={primaryChannel}
            onValueChange={setPrimaryChannel}
            disabled={loading}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select your main platform" />
            </SelectTrigger>
            <SelectContent>
              {PRIMARY_CHANNEL_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="aff-audience">Audience Size</Label>
          <Input
            id="aff-audience"
            name="audience_size"
            placeholder="e.g. 10k followers, 5k monthly visits"
            disabled={loading}
          />
          <p className="text-left text-muted-foreground text-xs">
            Optional: followers, subscribers, or monthly visits
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="aff-niche">Niche / Industry</Label>
          <Input
            id="aff-niche"
            name="niche"
            placeholder="e.g. SaaS, marketing, small business"
            disabled={loading}
          />
        </div>
      </div>

      {/* Marketing Approach */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Marketing Approach</h2>
        <div className="space-y-2">
          <Label htmlFor="aff-approach">How do you plan to promote?</Label>
          <Textarea
            id="aff-approach"
            name="marketing_approach"
            placeholder="e.g. Reviews, tutorials, email marketing, paid ads..."
            rows={3}
            disabled={loading}
            className="resize-y"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="aff-commission">Preferred Commission Payout Percentage</Label>
          <Input
            id="aff-commission"
            name="commission_payout_percent"
            type="number"
            min={0}
            max={100}
            step={0.5}
            placeholder="e.g. 20"
            disabled={loading}
          />
          <p className="text-left text-muted-foreground text-xs">Number only (20% for first 100)</p>
        </div>
      </div>

      {/* Agreement */}
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <Checkbox
            id="aff-terms"
            checked={agreedTerms}
            onCheckedChange={(checked) => setAgreedTerms(checked === true)}
            disabled={loading}
            className="mt-0.5"
          />
          <Label
            htmlFor="aff-terms"
            className="cursor-pointer text-sm font-normal leading-relaxed"
          >
            I agree to the{' '}
            <Link
              href="/affiliate/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2 hover:no-underline"
            >
              Affiliate Terms and Conditions
            </Link>
            .
          </Label>
        </div>
      </div>

      {showTurnstile && (
        <Turnstile
          ref={turnstileRef}
          onVerify={setCaptchaToken}
          onExpire={() => setCaptchaToken(null)}
        />
      )}
      {error && (
        <p className="text-destructive text-sm">{error}</p>
      )}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? 'Submitting...' : 'Submit application'}
      </Button>
    </form>
  )
}
