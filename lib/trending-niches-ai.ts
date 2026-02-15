/**
 * Monetization-focused trend analyst: from a pool of trending topics, pick the TOP 6
 * that indicate BUYING SIGNALS for freelancers/agencies. Returns score, reason, target business, service_to_sell.
 */

export type TrendCandidate = {
  query: string
  search_volume: number
  category_name: string
}

export type PickedTrend = TrendCandidate & {
  lead_score: number
  reason: string
  target_business: string
  service_to_sell: string
}

const PICK_COUNT = 6
const MODEL = "gpt-4o-mini"
const MAX_CANDIDATES = 80

const SYSTEM_PROMPT = `You are a monetization-focused trend analyst for freelancers and agencies.

Your job is NOT to explain trends.
Your job is to detect BUYING SIGNALS.

You are given trending search topics.

Only select trends that indicate:
- Businesses will need services
- Urgency, regulation, funding, layoffs, hiring waves
- New software adoption
- Market disruption
- Local service demand spikes

Reject trends that are:
- Cities or locations alone
- Celebrity or political drama
- General news
- Informational without service angle

Before selecting a trend, ask internally:
"Can a freelancer or agency realistically sell a service based on this trend within 7-14 days?"

If NO → discard it.

Score each remaining trend 1-10:

10 = Strong urgency + clear paying target audience + easy to target via search
7-9 = Clear service angle but moderate urgency
4-6 = Weak or indirect monetization
1-3 = Not monetizable

Select the TOP 6 only`

const OUTPUT_FORMAT = `Output format for each selected trend:
- Trend (use EXACT string from the list)
- Lead Potential Score (1-10)
- Target business
- Service to sell (what a freelancer/agency can sell)
- Reason (1 short sentence explaining briefly WHY it can generate leads)

Return ONLY a valid JSON array. No markdown or extra text. Each object must have exact keys: trend, lead_score, target_business, service_to_sell, reason.

Example:
[{"trend":"hire react developer","lead_score":9,"target_business":"Tech companies, startups","service_to_sell":"Recruitment, staffing, or contract dev placement","reason":"Companies actively hiring need recruitment and staffing services."},...]`

export async function pickTopSixForLeads(
  candidates: TrendCandidate[],
  openaiKey: string | undefined
): Promise<PickedTrend[]> {
  const sorted = [...candidates].sort((a, b) => b.search_volume - a.search_volume).slice(0, MAX_CANDIDATES)
  if (sorted.length === 0) return []
  if (sorted.length <= PICK_COUNT && !openaiKey?.trim()) {
    return sorted.map((t) => ({ ...t, lead_score: 0, reason: "", target_business: "", service_to_sell: "" }))
  }

  if (!openaiKey?.trim()) {
    return sorted.slice(0, PICK_COUNT).map((t) => ({ ...t, lead_score: 0, reason: "", target_business: "", service_to_sell: "" }))
  }

  const list = sorted.map((t) => `${t.query} (${t.search_volume.toLocaleString()} searches, ${t.category_name})`).join("\n")

  const userPrompt = `List of trending search topics:

${list}

${OUTPUT_FORMAT}`

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.3,
        max_tokens: 1200,
      }),
    })
    if (!res.ok) {
      const err = await res.text()
      console.warn("Trending niches AI pick failed:", res.status, err)
      return fallbackTop(sorted)
    }
    const data = await res.json()
    const content = data.choices?.[0]?.message?.content?.trim()
    if (!content) return fallbackTop(sorted)

    let raw = content.trim()
    if (raw.includes("```")) {
      raw = raw.replace(/^.*```(?:json)?\s*/i, "").replace(/\s*```[\s\S]*$/, "").trim()
    }
    const parsed = JSON.parse(raw) as Array<{ trend: string; lead_score: number; reason: string; target_business: string; service_to_sell?: string }>
    if (!Array.isArray(parsed) || parsed.length === 0) return fallbackTop(sorted)

    const byQuery = new Map(sorted.map((t) => [t.query.toLowerCase().trim(), t]))
    const chosen: PickedTrend[] = []
    for (const item of parsed.slice(0, PICK_COUNT)) {
      const key = String(item.trend ?? "").trim().toLowerCase()
      const candidate = byQuery.get(key) ?? sorted.find((t) => t.query.toLowerCase().trim() === key)
      if (!candidate) continue
      const score = typeof item.lead_score === "number" ? Math.max(1, Math.min(10, item.lead_score)) : 0
      chosen.push({
        ...candidate,
        lead_score: score,
        reason: String(item.reason ?? "").trim().slice(0, 200),
        target_business: String(item.target_business ?? "").trim().slice(0, 120),
        service_to_sell: String(item.service_to_sell ?? "").trim().slice(0, 150),
      })
    }
    if (chosen.length >= PICK_COUNT) return chosen
    const used = new Set(chosen.map((t) => t.query.toLowerCase()))
    for (const t of sorted) {
      if (chosen.length >= PICK_COUNT) break
      if (!used.has(t.query.toLowerCase())) {
        chosen.push({ ...t, lead_score: 0, reason: "", target_business: "", service_to_sell: "" })
        used.add(t.query.toLowerCase())
      }
    }
    return chosen
  } catch (e) {
    console.warn("Trending niches AI pick error:", e)
    return fallbackTop(sorted)
  }
}

function fallbackTop(candidates: TrendCandidate[]): PickedTrend[] {
  return candidates.slice(0, PICK_COUNT).map((t) => ({ ...t, lead_score: 0, reason: "", target_business: "", service_to_sell: "" }))
}
