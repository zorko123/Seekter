import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json()

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'Valid email is required' },
        { status: 400 }
      )
    }

    const accountId = process.env.NEXT_PUBLIC_MAILERLITE_ACCOUNT_ID
    const formId = process.env.NEXT_PUBLIC_MAILERLITE_FORM_ID

    if (!accountId || !formId) {
      console.error('MailerLite account ID or form ID is not configured')
      return NextResponse.json(
        { error: 'MailerLite account ID and form ID must be configured' },
        { status: 500 }
      )
    }

    // Use MailerLite JSONP endpoint for form subscriptions
    // Format: https://assets.mailerlite.com/jsonp/{ACCOUNT_ID}/forms/{FORM_ID}/subscribe
    const jsonpUrl = `https://assets.mailerlite.com/jsonp/${accountId}/forms/${formId}/subscribe`
    
    // Build form data as URLSearchParams (application/x-www-form-urlencoded)
    const body = new URLSearchParams({
      'fields[email]': email,
      'ml-submit': '1',
      'anticsrf': 'true',
    })

    const response = await fetch(jsonpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    })

    // MailerLite JSONP endpoint may not return standard JSON
    // If response is ok, consider it successful
    if (!response.ok) {
      const errorData = await response.text()
      console.error('MailerLite JSONP error:', errorData)
      return NextResponse.json(
        { error: 'Failed to subscribe to MailerLite' },
        { status: response.status }
      )
    }

    // Try to parse response, but don't fail if it's not JSON
    let data
    try {
      const responseText = await response.text()
      data = JSON.parse(responseText)
    } catch {
      // If we can't parse it, assume success if status is OK
      data = { success: true }
    }

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('Subscription error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
