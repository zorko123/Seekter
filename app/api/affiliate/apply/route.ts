import { NextResponse } from 'next/server'
import { verifyTurnstileToken } from '@/lib/turnstile'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const {
      name,
      email,
      phone,
      website_url,
      social_profiles,
      primary_channel,
      audience_size,
      niche,
      marketing_approach,
      commission_payout_percent,
      agreed_terms,
      captchaToken,
    } = body

    const valid = await verifyTurnstileToken(captchaToken)
    if (!valid) {
      return NextResponse.json(
        { error: 'CAPTCHA verification failed. Please try again.' },
        { status: 400 }
      )
    }

    if (!name?.trim() || !email?.trim()) {
      return NextResponse.json(
        { error: 'Name and email are required' },
        { status: 400 }
      )
    }

    if (!agreed_terms) {
      return NextResponse.json(
        { error: 'You must agree to the Affiliate Terms and Conditions' },
        { status: 400 }
      )
    }

    const apiKey = process.env.MAILERLITE_API_KEY
    const affiliateGroupId = process.env.MAILERLITE_AFFILIATE_GROUP_ID

    if (!apiKey || !affiliateGroupId) {
      console.error('MailerLite: MAILERLITE_API_KEY or MAILERLITE_AFFILIATE_GROUP_ID not set')
      return NextResponse.json(
        { error: 'Affiliate form is not configured' },
        { status: 500 }
      )
    }

    const response = await fetch(
      'https://connect.mailerlite.com/api/subscribers',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          email: (email as string).trim(),
          fields: {
            name: (name as string).trim(),
            phone: (phone as string)?.trim() || '',
            website_url: (website_url as string)?.trim() || '',
            social_profiles: (social_profiles as string)?.trim() || '',
            primary_channel: (primary_channel as string)?.trim() || '',
            audience_size: (audience_size as string)?.trim() || '',
            niche: (niche as string)?.trim() || '',
            marketing_approach: (marketing_approach as string)?.trim() || '',
            commission_payout_percent: (commission_payout_percent as string)?.trim() || '',
            source: 'affiliate_apply',
          },
          groups: [affiliateGroupId],
          status: 'active',
        }),
      }
    )

    if (!response.ok) {
      const error = await response.text()
      console.error('MailerLite error:', error)
      return NextResponse.json(
        { error: 'Failed to submit application' },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Affiliate apply API error:', error)
    return NextResponse.json(
      { error: 'Server error' },
      { status: 500 }
    )
  }
}
