import { NextResponse } from 'next/server'
import { verifyTurnstileToken } from '@/lib/turnstile'

export async function POST(req: Request) {
  try {
    const { name, email, topic, message, captchaToken } = await req.json()

    const valid = await verifyTurnstileToken(captchaToken)
    if (!valid) {
      return NextResponse.json(
        { error: 'CAPTCHA verification failed. Please try again.' },
        { status: 400 }
      )
    }

    if (!name?.trim() || !email?.trim() || !message?.trim()) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const apiKey = process.env.MAILERLITE_API_KEY
    const contactGroupId = process.env.MAILERLITE_CONTACT_GROUP_ID

    if (!apiKey || !contactGroupId) {
      console.error('MailerLite: MAILERLITE_API_KEY or MAILERLITE_CONTACT_GROUP_ID not set')
      return NextResponse.json(
        { error: 'Contact form is not configured' },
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
          email: email.trim(),
          fields: {
            name: name.trim(),
            message: (message as string).trim(),
            topic: topic || '',
            source: 'contact_form',
          },
          groups: [contactGroupId],
          status: 'active',
        }),
      }
    )

    if (!response.ok) {
      const error = await response.text()
      console.error('MailerLite error:', error)
      return NextResponse.json(
        { error: 'Failed to send message' },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Contact API error:', error)
    return NextResponse.json(
      { error: 'Server error' },
      { status: 500 }
    )
  }
}
