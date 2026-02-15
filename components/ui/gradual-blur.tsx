'use client'

import React, {
  CSSProperties,
  useEffect,
  useRef,
  useState,
  useMemo,
  PropsWithChildren,
} from 'react'
import * as math from 'mathjs'

type GradualBlurProps = PropsWithChildren<{
  position?: 'top' | 'bottom' | 'left' | 'right'
  strength?: number
  height?: string
  width?: string
  divCount?: number
  exponential?: boolean
  zIndex?: number
  animated?: boolean | 'scroll'
  duration?: string
  easing?: string
  opacity?: number
  curve?: 'linear' | 'bezier' | 'ease-in' | 'ease-out' | 'ease-in-out'
  responsive?: boolean
  mobileHeight?: string
  tabletHeight?: string
  desktopHeight?: string
  mobileWidth?: string
  tabletWidth?: string
  desktopWidth?: string
  preset?:
    | 'top'
    | 'bottom'
    | 'left'
    | 'right'
    | 'subtle'
    | 'intense'
    | 'smooth'
    | 'sharp'
    | 'header'
    | 'footer'
    | 'sidebar'
    | 'page-header'
    | 'page-footer'
  gpuOptimized?: boolean
  hoverIntensity?: number
  target?: 'parent' | 'page'
  onAnimationComplete?: () => void
  className?: string
  style?: CSSProperties
}>

const DEFAULT_CONFIG: Partial<GradualBlurProps> = {
  position: 'bottom',
  strength: 2,
  height: '6rem',
  divCount: 5,
  exponential: false,
  zIndex: 1000,
  animated: false,
  duration: '0.3s',
  easing: 'ease-out',
  opacity: 1,
  curve: 'linear',
  responsive: false,
  target: 'parent',
  className: '',
  style: {},
}

const PRESETS: Record<string, Partial<GradualBlurProps>> = {
  top: { position: 'top', height: '6rem' },
  bottom: { position: 'bottom', height: '6rem' },
  left: { position: 'left', height: '6rem' },
  right: { position: 'right', height: '6rem' },
  subtle: { height: '4rem', strength: 1, opacity: 0.8, divCount: 3 },
  intense: { height: '10rem', strength: 4, divCount: 8, exponential: true },
  smooth: { height: '8rem', curve: 'bezier', divCount: 10 },
  sharp: { height: '5rem', curve: 'linear', divCount: 4 },
  header: { position: 'top', height: '8rem', curve: 'ease-out' },
  footer: { position: 'bottom', height: '8rem', curve: 'ease-out' },
  sidebar: { position: 'left', height: '6rem', strength: 2.5 },
  'page-header': {
    position: 'top',
    height: '10rem',
    target: 'page',
    strength: 3,
  },
  'page-footer': {
    position: 'bottom',
    height: '10rem',
    target: 'page',
    strength: 3,
  },
}

const CURVE_FUNCTIONS: Record<string, (p: number) => number> = {
  linear: (p) => p,
  bezier: (p) => p * p * (3 - 2 * p),
  'ease-in': (p) => p * p,
  'ease-out': (p) => 1 - Math.pow(1 - p, 2),
  'ease-in-out': (p) =>
    p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2,
}

const mergeConfigs = (
  ...configs: Partial<GradualBlurProps>[]
): Partial<GradualBlurProps> => {
  return configs.reduce((acc, config) => ({ ...acc, ...config }), {})
}

const getGradientDirection = (position: string): string => {
  const directions: Record<string, string> = {
    top: 'to top',
    bottom: 'to bottom',
    left: 'to left',
    right: 'to right',
  }
  return directions[position] || 'to bottom'
}

const debounce = <T extends (...a: unknown[]) => void>(fn: T, wait: number) => {
  let t: ReturnType<typeof setTimeout>
  return (...a: Parameters<T>) => {
    clearTimeout(t)
    t = setTimeout(() => fn(...a), wait)
  }
}

const useResponsiveDimension = (
  responsive: boolean | undefined,
  config: Partial<GradualBlurProps>,
  key: keyof GradualBlurProps
) => {
  const [val, setVal] = useState<string | undefined>(
    config[key] as string | undefined
  )
  useEffect(() => {
    if (!responsive) return
    const calc = () => {
      const w = window.innerWidth
      let v: string | undefined = config[key] as string | undefined
      const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
      const k = cap(key as string)
      const c = config as Record<string, string | undefined>
      if (w <= 480 && c['mobile' + k]) v = c['mobile' + k]
      else if (w <= 768 && c['tablet' + k]) v = c['tablet' + k]
      else if (w <= 1024 && c['desktop' + k]) v = c['desktop' + k]
      setVal(v)
    }
    const deb = debounce(calc, 100)
    calc()
    window.addEventListener('resize', deb)
    return () => window.removeEventListener('resize', deb)
  }, [responsive, config, key])
  return responsive ? val : (config[key] as string | undefined)
}

const useIntersectionObserver = (
  ref: React.RefObject<HTMLDivElement | null>,
  shouldObserve: boolean = false
) => {
  const [isVisible, setIsVisible] = useState(!shouldObserve)

  useEffect(() => {
    if (!shouldObserve || !ref.current) return
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.1 }
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref, shouldObserve])

  return isVisible
}

const injectStyles = () => {
  if (typeof document === 'undefined') return
  const id = 'gradual-blur-styles'
  if (document.getElementById(id)) return
  const el = document.createElement('style')
  el.id = id
  el.textContent = `.gradual-blur{pointer-events:none;transition:opacity .3s ease-out}.gradual-blur-inner{pointer-events:none}`
  document.head.appendChild(el)
}

const GradualBlur: React.FC<GradualBlurProps> = (props) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const [isHovered, setIsHovered] = useState(false)

  useEffect(() => {
    injectStyles()
  }, [])

  const config = useMemo(() => {
    const presetConfig =
      props.preset && PRESETS[props.preset] ? PRESETS[props.preset] : {}
    return mergeConfigs(
      DEFAULT_CONFIG,
      presetConfig,
      props
    ) as GradualBlurProps & typeof DEFAULT_CONFIG
  }, [props])

  const responsiveHeight = useResponsiveDimension(
    config.responsive,
    config,
    'height'
  )
  const responsiveWidth = useResponsiveDimension(
    config.responsive,
    config,
    'width'
  )

  const isVisible = useIntersectionObserver(
    containerRef,
    config.animated === 'scroll'
  )

  const blurDivs = useMemo(() => {
    const divs: React.ReactNode[] = []
    const divCount = config.divCount ?? 5
    const increment = 100 / divCount
    const strength = config.strength ?? 1
    const currentStrength =
      isHovered && config.hoverIntensity
        ? strength * config.hoverIntensity
        : strength

    const curveFunc = CURVE_FUNCTIONS[config.curve ?? 'linear'] || CURVE_FUNCTIONS.linear

    for (let i = 1; i <= divCount; i++) {
      let progress = i / divCount
      progress = curveFunc(progress)

      let blurValue: number
      if (config.exponential) {
        blurValue =
          Number(math.pow(2, progress * 4)) * 0.0625 * currentStrength
      } else {
        blurValue =
          0.0625 * (progress * divCount + 1) * currentStrength
      }

      const p1 = math.round((increment * i - increment) * 10) / 10
      const p2 = math.round(increment * i * 10) / 10
      const p3 = math.round((increment * i + increment) * 10) / 10
      const p4 = math.round((increment * i + increment * 2) * 10) / 10

      let gradient = `transparent ${p1}%, black ${p2}%`
      if (p3 <= 100) gradient += `, black ${p3}%`
      if (p4 <= 100) gradient += `, transparent ${p4}%`

      const direction = getGradientDirection(config.position ?? 'bottom')

      const divStyle: CSSProperties = {
        maskImage: `linear-gradient(${direction}, ${gradient})`,
        WebkitMaskImage: `linear-gradient(${direction}, ${gradient})`,
        backdropFilter: `blur(${blurValue.toFixed(3)}rem)`,
        opacity: config.opacity,
        transition:
          config.animated && config.animated !== 'scroll'
            ? `backdrop-filter ${config.duration} ${config.easing}`
            : undefined,
      }

      divs.push(<div key={i} className="absolute inset-0" style={divStyle} />)
    }

    return divs
  }, [config, isHovered])

  const containerStyle: CSSProperties = useMemo(() => {
    const position = config.position ?? 'bottom'
    const isVertical = ['top', 'bottom'].includes(position)
    const isHorizontal = ['left', 'right'].includes(position)
    const isPageTarget = config.target === 'page'

    const baseStyle: CSSProperties = {
      position: isPageTarget ? 'fixed' : 'absolute',
      pointerEvents: config.hoverIntensity ? 'auto' : 'none',
      opacity: isVisible ? 1 : 0,
      transition: config.animated
        ? `opacity ${config.duration} ${config.easing}`
        : undefined,
      zIndex: isPageTarget ? (config.zIndex ?? 0) + 100 : (config.zIndex ?? 0),
      ...config.style,
    }

    if (isVertical) {
      baseStyle.height = responsiveHeight || config.height
      baseStyle.width = responsiveWidth || config.width || '100%'
      if (position === 'top') baseStyle.top = 0
      else baseStyle.bottom = 0
      baseStyle.left = 0
      baseStyle.right = 0
    } else if (isHorizontal) {
      baseStyle.width = responsiveWidth || responsiveHeight || config.height
      baseStyle.height = '100%'
      if (position === 'left') baseStyle.left = 0
      else baseStyle.right = 0
      baseStyle.top = 0
      baseStyle.bottom = 0
    }

    return baseStyle
  }, [config, responsiveHeight, responsiveWidth, isVisible])

  const { hoverIntensity, animated, onAnimationComplete, duration } = config
  useEffect(() => {
    if (isVisible && animated === 'scroll' && onAnimationComplete) {
      const t = setTimeout(
        () => onAnimationComplete(),
        parseFloat(duration ?? '0') * 1000
      )
      return () => clearTimeout(t)
    }
  }, [isVisible, animated, onAnimationComplete, duration])

  return (
    <div
      ref={containerRef}
      className={`gradual-blur relative isolate ${config.target === 'page' ? 'gradual-blur-page' : 'gradual-blur-parent'} ${config.className}`}
      style={containerStyle}
      onMouseEnter={hoverIntensity ? () => setIsHovered(true) : undefined}
      onMouseLeave={hoverIntensity ? () => setIsHovered(false) : undefined}
    >
      <div className="relative h-full w-full">{blurDivs}</div>
      {props.children && <div className="relative">{props.children}</div>}
    </div>
  )
}

const GradualBlurMemo = React.memo(GradualBlur) as React.MemoExoticComponent<
  React.FC<GradualBlurProps>
> & {
  PRESETS: typeof PRESETS
  CURVE_FUNCTIONS: typeof CURVE_FUNCTIONS
}
GradualBlurMemo.displayName = 'GradualBlur'
GradualBlurMemo.PRESETS = PRESETS
GradualBlurMemo.CURVE_FUNCTIONS = CURVE_FUNCTIONS

export default GradualBlurMemo
