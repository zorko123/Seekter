'use client'

import React from 'react'
import { motion } from 'framer-motion'

const ORANGE_STREAK = 'rgb(251, 146, 60)' // brand orange, same light/dark

interface TyndallEffectProps {
  streakColor?: string
  /** Delay in seconds before rays animate in (hero loads first) */
  enterDelay?: number
  children: React.ReactNode
  /** Optional slot for particles (rendered inside the effect, with mask) */
  particles?: React.ReactNode
}

export function TyndallEffect({
  streakColor = ORANGE_STREAK,
  enterDelay = 0.4,
  children,
  particles,
}: TyndallEffectProps) {
  const wrapperStyle = { '--streak-color': streakColor } as React.CSSProperties
  const duration = 2

  return (
    <div
      className="sui-tyndall-effect relative flex min-h-screen w-full flex-col overflow-hidden"
      style={wrapperStyle}
    >
      {/* Streaks - original positioning, pushed a bit left */}
      <motion.div
        className="streak pointer-events-none absolute left-[-76vw] top-[48vw] h-24 w-[200%] flex-none overflow-hidden mix-blend-overlay lg:left-[-40vw] lg:top-[32vw] lg:h-56 lg:w-[150%] xl:left-[-28vw] xl:top-[21vw]"
        initial={{ opacity: 0, rotate: 40, scaleY: 0.5 }}
        animate={{ opacity: 0.8, rotate: 40, scaleY: 1 }}
        transition={{ duration, delay: enterDelay }}
      />
      <motion.div
        className="streak pointer-events-none absolute left-[-72vw] top-[40vw] h-12 w-[200%] flex-none overflow-hidden mix-blend-overlay lg:left-[-36vw] lg:top-[24vw] lg:h-24 lg:w-[150%] xl:left-[-20vw] xl:top-[17vw]"
        initial={{ opacity: 0, rotate: 32, scaleY: 0.5 }}
        animate={{ opacity: 0.92, rotate: 32, scaleY: 1 }}
        transition={{ duration, delay: enterDelay }}
      />
      <motion.div
        className="streak pointer-events-none absolute left-[-44vw] top-[32vw] h-20 w-[200%] flex-none overflow-hidden mix-blend-overlay lg:left-[-24vw] lg:top-[18vw] lg:h-48 lg:w-[150%] xl:left-[-18vw] xl:top-[10vw]"
        initial={{ opacity: 0, rotate: 24, scaleY: 0.5 }}
        animate={{ opacity: 1, rotate: 24, scaleY: 1 }}
        transition={{ duration, delay: enterDelay }}
      />

      {particles && (
        <div className="particles-effect absolute left-0 right-0 top-0 h-screen flex-none">
          {particles}
        </div>
      )}

      {children}
    </div>
  )
}
