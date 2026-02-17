"use client"

import { forwardRef, useState, useEffect, useRef, useImperativeHandle } from "react"
import { Turnstile as TurnstileWidget } from "react-turnstile"

/** Ref type for our Turnstile wrapper (reset is used after submit). */
export interface TurnstileRefInstance {
  reset: () => void
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || ""

/**
 * Use this on auth and form pages to only show Turnstile when we have a site key
 * and we're not on localhost (so Cloudflare domain restriction doesn't block local dev).
 */
export function useShowTurnstile(): boolean {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const hasKey = !!SITE_KEY
    const hostname = typeof window !== "undefined" ? window.location.hostname : ""
    const isLocalDev =
      hostname === "localhost" || hostname === "127.0.0.1" || hostname === ""
    setShow(hasKey && !isLocalDev)
  }, [])
  return show
}

export interface TurnstileProps {
  onVerify: (token: string) => void
  onExpire?: () => void
  theme?: "light" | "dark" | "auto"
  size?: "normal" | "compact" | "invisible"
  /**
   * "render" (default for invisible): challenge runs on widget load, token ready via onVerify.
   * "execute": challenge runs only after calling ref.execute() – use for submit-triggered flow.
   */
  execution?: "render" | "execute"
  className?: string
}

/** Cloudflare Turnstile widget (invisible by default). Pass token to onVerify; use ref to call reset() after submit. */
export const Turnstile = forwardRef<TurnstileRefInstance, TurnstileProps>(
  function Turnstile(
    { onVerify, onExpire, theme = "auto", size = "invisible", execution = "render", className },
    ref
  ) {
    const boundRef = useRef<{ reset: () => void } | null>(null)

    useImperativeHandle(ref, () => ({
      reset: () => boundRef.current?.reset(),
    }))

    if (!SITE_KEY) {
      return null
    }

    return (
      <div className={className} aria-hidden={size === "invisible"}>
        <TurnstileWidget
          sitekey={SITE_KEY}
          onVerify={onVerify}
          onExpire={onExpire}
          onLoad={(_widgetId, bound) => {
            boundRef.current = bound
          }}
          theme={theme}
          size={size}
          execution={size === "invisible" ? execution : undefined}
        />
      </div>
    )
  }
)
