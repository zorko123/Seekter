'use client'

import { motion } from 'motion/react'

const variants = {
  hidden: {
    opacity: 0,
    filter: 'blur(12px)',
    y: 24,
  },
  visible: {
    opacity: 1,
    filter: 'blur(0px)',
    y: 0,
    transition: {
      type: 'spring' as const,
      bounce: 0.3,
      duration: 0.8,
    },
  },
}

type ScrollRevealProps = {
  children: React.ReactNode
  className?: string
  as?: 'div' | 'section' | 'article'
}

export function ScrollReveal({
  children,
  className,
  as = 'div',
}: ScrollRevealProps) {
  const Component = motion[as] as typeof motion.div
  return (
    <Component
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-60px 0px -60px 0px', amount: 0.15 }}
      variants={variants}
      className={className}
    >
      {children}
    </Component>
  )
}
