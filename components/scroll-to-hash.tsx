'use client'

import { useEffect } from 'react'

function scrollToHash() {
  const hash = typeof window !== 'undefined' ? window.location.hash : ''
  if (!hash) return
  const id = hash.slice(1)
  const el = document.getElementById(id)
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

export function ScrollToHash() {
  useEffect(() => {
    // Scroll to hash on mount (e.g. navigated from /contact-us to /#how-it-works)
    const t = setTimeout(scrollToHash, 100)
    // Also on hashchange (e.g. clicked "How it works" while already on homepage)
    window.addEventListener('hashchange', scrollToHash)
    return () => {
      clearTimeout(t)
      window.removeEventListener('hashchange', scrollToHash)
    }
  }, [])

  return null
}
