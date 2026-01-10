'use client'

import React from 'react'
import { motion } from 'motion/react'
import { useTheme } from 'next-themes'

interface ParticlesProps {
  count?: number
  color?: string
}

export function Particles({ count = 20, color = 'rgb(251, 146, 60)' }: ParticlesProps) {
  const { theme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  const [particles, setParticles] = React.useState<Array<{
    id: number
    x: number
    y: number
    size: number
    duration: number
    delay: number
  }>>([])

  React.useEffect(() => {
    setMounted(true)
    // Generate particles only on client side to avoid hydration mismatch
    setParticles(
      Array.from({ length: count }, (_, i) => ({
        id: i,
        x: (i / count) * 100 + (Math.random() * 5 - 2.5), // More even distribution with slight randomness
        y: Math.random() * 100,
        size: Math.random() * 4 + 2,
        duration: Math.random() * 5 + 5, // Faster: reduced from 10-20 to 5-10
        delay: Math.random() * 2,
      }))
    )
  }, [count])

  const isDark = mounted && (resolvedTheme === 'dark' || theme === 'dark')
  const particleColor = isDark ? color : 'rgba(0, 0, 0, 0.6)' // More black/darker for light theme

  return (
    <>
      {particles.map((particle) => (
        <motion.div
          key={particle.id}
          className="absolute rounded-full pointer-events-none"
          style={{
            left: `${particle.x}%`,
            top: `${particle.y}%`,
            width: `${particle.size}px`,
            height: `${particle.size}px`,
            backgroundColor: particleColor,
            opacity: isDark ? 0.6 : 0.7, // More visible/darker on light theme
            boxShadow: `0 0 ${particle.size * 2}px ${particleColor}`,
          }}
          animate={{
            y: [0, -30, 0],
            x: [0, Math.random() * 20 - 10, 0],
            opacity: [0.3, 0.8, 0.3],
            scale: [1, 1.2, 1],
          }}
          transition={{
            duration: particle.duration,
            repeat: Infinity,
            delay: particle.delay,
            ease: 'easeInOut',
          }}
        />
      ))}
    </>
  )
}
