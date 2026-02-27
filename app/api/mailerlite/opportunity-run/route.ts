import { NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const { name, email } = (await request.json()) as { name?: string; email?: string }

    if (!email?.trim() || !email.includes("@")) {
      return NextResponse.json(
        { error: "Valid email is required" },
        { status: 400 }
      )
    }

    const apiKey = process.env.MAILERLITE_API_KEY
    const groupId = process.env.MAILERLITE_OPPORTUNITY_GROUP_ID

    if (!apiKey || !groupId) {
      console.error("MailerLite: MAILERLITE_API_KEY or MAILERLITE_OPPORTUNITY_GROUP_ID not set")
      return NextResponse.json(
        { error: "Notification list is not configured" },
        { status: 500 }
      )
    }

    const response = await fetch("https://connect.mailerlite.com/api/subscribers", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        email: email.trim(),
        fields: {
          name: (name || "").trim(),
          source: "opportunity_run",
        },
        groups: [groupId],
        status: "active",
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error("MailerLite opportunity-run error:", errorText)
      return NextResponse.json(
        { error: "Failed to join the list" },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Opportunity run subscribe error:", error)
    return NextResponse.json(
      { error: "Server error" },
      { status: 500 }
    )
  }
}
