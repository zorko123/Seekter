'use client'

import { useState, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Turnstile, useShowTurnstile, type TurnstileRefInstance } from '@/components/ui/turnstile'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const TOPIC_OPTIONS = [
  { value: 'sales', label: 'Sales inquiry' },
  { value: 'demo', label: 'Product demo' },
  { value: 'pricing', label: 'Pricing question' },
  { value: 'support', label: 'Technical support' },
  { value: 'partnerships', label: 'Partnerships' },
  { value: 'other', label: 'Other' },
] as const

export default function ContactForm() {
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [topic, setTopic] = useState<string>('')
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const turnstileRef = useRef<TurnstileRefInstance>(null)
  const showTurnstile = useShowTurnstile()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    if (!topic) {
      setError('Please select what you need help with.')
      return
    }
    if (showTurnstile && !captchaToken) {
      setError('Please complete the verification below.')
      return
    }
    setLoading(true)

    const form = e.currentTarget
    const formData = new FormData(form)

    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: formData.get('name'),
        email: formData.get('email'),
        topic,
        message: formData.get('message'),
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
      setTopic('')
    } else {
      setError(data.error || 'Something went wrong. Please try again.')
    }
  }

  if (success) {
    return (
      <p className="text-muted-foreground text-xl font-medium md:text-2xl">
        Thanks! We&apos;ll get back to you soon.
      </p>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-md space-y-6">
      <div className="space-y-2">
        <Label htmlFor="contact-name">Name</Label>
        <Input
          id="contact-name"
          name="name"
          placeholder="Your name"
          required
          disabled={loading}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="contact-email">Email</Label>
        <Input
          id="contact-email"
          name="email"
          type="email"
          placeholder="you@example.com"
          required
          disabled={loading}
        />
      </div>
      <div className="space-y-2">
        <Label>What can we help you with?</Label>
        <Select
          name="topic"
          value={topic}
          onValueChange={setTopic}
          required
          disabled={loading}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select an option" />
          </SelectTrigger>
          <SelectContent>
            {TOPIC_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="contact-message">Message</Label>
        <Textarea
          id="contact-message"
          name="message"
          placeholder="Your message"
          required
          rows={5}
          disabled={loading}
          className="min-h-[120px] resize-y"
        />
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
        {loading ? 'Sending...' : 'Send message'}
      </Button>
    </form>
  )
}
