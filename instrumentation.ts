export function register() {
  // No-op: PostHog server is lazy-initialized in onRequestError
}

export const onRequestError = async (
  err: Error & { digest?: string },
  request: {
    path: string
    method: string
    headers: { [key: string]: string | string[] }
  },
  _context: {
    routeType?: string
    routePath?: string
  },
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY
  if (!key) return

  const { getPostHogServer } = await import("./lib/posthog-server")
  const posthog = getPostHogServer()
  if (!posthog) return

  let distinctId: string | undefined
  const cookieHeader = request.headers?.cookie
  if (cookieHeader) {
    const cookieString = Array.isArray(cookieHeader) ? cookieHeader.join("; ") : cookieHeader
    const match = cookieString.match(/ph_phc_.*?_posthog=([^;]+)/)
    if (match?.[1]) {
      try {
        const decoded = decodeURIComponent(match[1])
        const data = JSON.parse(decoded) as { distinct_id?: string }
        distinctId = data.distinct_id
      } catch {
        // ignore cookie parse errors
      }
    }
  }

  await posthog.captureException(err, distinctId, {
    path: request.path,
    method: request.method,
    routeType: _context?.routeType,
    routePath: _context?.routePath,
  })
}
