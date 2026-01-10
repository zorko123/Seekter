'use client'

import React from 'react'
import { motion } from 'motion/react'
import { useTheme } from 'next-themes'

interface TyndallEffectProps {
  streakColor?: string
  children?: React.ReactNode
  particles?: React.ReactNode
}

export function TyndallEffect({ 
  streakColor = 'rgb(255, 255, 255)',
  children,
  particles 
}: TyndallEffectProps) {
  const { theme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  const isDark = mounted && (resolvedTheme === 'dark' || theme === 'dark')
  
  // Adjust streak color for light theme visibility - darker for better visibility
  const effectiveStreakColor = isDark ? streakColor : 'rgba(0, 0, 0, 0.25)'
  
  const wrapperStyle: React.CSSProperties = {
    '--streak-color': effectiveStreakColor,
  } as React.CSSProperties

  return (
    <div
      className="sui-tyndall-effect relative w-full"
      style={wrapperStyle}
    >
      <motion.div
        className={`streak flex-none overflow-hidden pointer-events-none absolute w-[200%] lg:w-[150%] h-24 lg:h-56 left-[-80vw] top-[-10vw] lg:left-[-60vw] lg:top-[-5vw] xl:left-[-50vw] xl:top-[-3vw] z-0 ${isDark ? 'mix-blend-overlay' : 'mix-blend-multiply'}`}
        initial={{ opacity: 0, rotate: 40, scaleY: 0.5 }}
        animate={{ opacity: isDark ? 0.8 : 0.5, rotate: 40, scaleY: 1 }}
        transition={{ duration: 2 }}
      />
      <motion.div
        className={`streak flex-none overflow-hidden pointer-events-none absolute w-[200%] lg:w-[150%] h-12 lg:h-24 left-[-75vw] top-[-5vw] lg:left-[-55vw] lg:top-[-2vw] xl:left-[-45vw] xl:top-[-1vw] z-0 ${isDark ? 'mix-blend-overlay' : 'mix-blend-multiply'}`}
        initial={{ opacity: 0, rotate: 32, scaleY: 0.5 }}
        animate={{ opacity: isDark ? 0.92 : 0.6, rotate: 32, scaleY: 1 }}
        transition={{ duration: 2 }}
      />
      <motion.div
        className={`streak flex-none overflow-hidden pointer-events-none absolute w-[200%] lg:w-[150%] h-20 lg:h-48 left-[-70vw] top-[0vw] lg:left-[-50vw] lg:top-[2vw] xl:left-[-40vw] xl:top-[3vw] z-0 ${isDark ? 'mix-blend-overlay' : 'mix-blend-multiply'}`}
        initial={{ opacity: 0, rotate: 24, scaleY: 0.5 }}
        animate={{ opacity: isDark ? 1 : 0.7, rotate: 24, scaleY: 1 }}
        transition={{ duration: 2 }}
      />
      {particles && (
        <div className="particles-effect flex-none h-screen absolute left-0 top-0 right-0 z-0">
          {particles}
        </div>
      )}
      <div className="relative z-10">
        {children}
      </div>
    </div>
  )
}
