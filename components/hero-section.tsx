'use client'

import React, { useRef, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { TextEffect } from '@/components/ui/text-effect'
import { AnimatedGroup } from '@/components/ui/animated-group'
import { Particles } from '@/components/ui/particles'
import { TyndallEffect } from '@/components/ui/tyndall-effect'
import { Button } from '@/components/ui/button'
import { HeroHeader } from './header'
import { LogoCloud } from './logo-cloud'
import ShinyText from './ui/shiny-text'
import FeaturesSection from './features-section'
import FindBusinessesSection from './find-businesses-section'
import IntegrationsSection from './integrations-section'
import NotEveryLeadSection from './not-every-lead-section'
import Features11Section from './features-11-section'
import HomePricingSection from './home-pricing-section'
import CallToActionSection from './call-to-action-section'
import FooterSection from './footer-section'
import GradualBlur from './ui/gradual-blur'
import { HomepageDiscountHandler } from './homepage-discount-handler'

const transitionVariants = {
    item: {
        hidden: {
            opacity: 0,
            filter: 'blur(12px)',
            y: 12,
        },
        visible: {
            opacity: 1,
            filter: 'blur(0px)',
            y: 0,
            transition: {
                type: 'spring' as const,
                bounce: 0.3,
                duration: 1.5,
            } as const,
        },
    },
} as const

export default function HeroSection() {
    const videoRef = useRef<HTMLVideoElement>(null)

    useEffect(() => {
        // Small delay to ensure DOM is ready
        const timer = setTimeout(() => {
            if (videoRef.current) {
                const video = videoRef.current
                console.log('Video element found, attempting to load:', video.src)
                video.load()
                video.play().catch((error) => {
                    console.error('Error playing video:', error)
                })
            }
        }, 100)
        
        return () => clearTimeout(timer)
    }, [])

    return (
        <>
            <Suspense fallback={null}>
                <HomepageDiscountHandler />
            </Suspense>
            <HeroHeader />

            <main className="relative overflow-hidden [--color-primary-foreground:var(--color-white)] [--color-primary:var(--color-green-600)]">
                <div className="relative w-full">
                    <TyndallEffect
                        streakColor="rgb(251, 146, 60)"
                        enterDelay={0.4}
                        particles={<Particles count={60} color="rgb(251, 146, 60)" />}
                    >
                    <div className="relative z-10">
                    <section>
                        <div className="relative mx-auto max-w-6xl px-6 pb-20 pt-32 lg:pt-48">
                        <div className="relative z-10 mx-auto max-w-4xl text-center">
                            <TextEffect
                                preset="fade-in-blur"
                                speedSegment={0.3}
                                as="h1"
                                className="text-balance text-5xl font-medium md:text-6xl">
                                Stop Chasing Leads. Start Choosing Clients.
                            </TextEffect>
                            <TextEffect
                                per="line"
                                preset="fade-in-blur"
                                speedSegment={0.3}
                                delay={0.5}
                                as="p"
                                className="mx-auto mt-6 max-w-2xl text-pretty text-lg">
                                Seekter helps you discover demand signals, qualify businesses, and uncover creative ways to monetize demand.
                            </TextEffect>

                            <AnimatedGroup
                                variants={{
                                    container: {
                                        visible: {
                                            transition: {
                                                staggerChildren: 0.05,
                                                delayChildren: 0.75,
                                            },
                                        },
                                    },
                                    ...transitionVariants,
                                }}
                                className="mt-12 flex flex-col sm:flex-row items-center justify-center gap-4">
                                <Button
                                    asChild
                                    size="lg"
                                    className="bg-orange-500 hover:bg-orange-600 text-white rounded-[calc(var(--radius)+0.25rem)] px-8">
                                    <Link href="/sign-up">Start Finding Clients</Link>
                                </Button>
                                <Link
                                    href="#how-it-works"
                                    className="text-muted-foreground hover:text-foreground text-base font-medium transition-colors no-underline">
                                    <ShinyText
                                      text="Explore How It Works"
                                      speed={2}
                                      delay={0}
                                      color="currentColor"
                                      shineColor="#ffffff"
                                      spread={120}
                                      direction="left"
                                    />
                                </Link>
                            </AnimatedGroup>

                            <AnimatedGroup
                                variants={{
                                    container: {
                                        visible: {
                                            transition: {
                                                staggerChildren: 0.05,
                                                delayChildren: 0.9,
                                            },
                                        },
                                    },
                                    ...transitionVariants,
                                }}
                                className="mt-32">
                                <div
                                    aria-hidden
                                    className="bg-radial from-primary/50 dark:from-primary/25 relative mx-auto max-w-[900px] w-full to-transparent to-55% text-left">
                                    <div className="bg-background border-border/50 absolute inset-0 mx-auto max-w-[900px] w-full -translate-x-3 -translate-y-12 rounded-[2rem] border p-2 [mask-image:linear-gradient(to_bottom,#000_50%,transparent_90%)] sm:-translate-x-6">
                                        <div className="relative h-full min-h-0 overflow-hidden rounded-[1.5rem] border p-2 pb-12 before:absolute before:inset-0 before:bg-[repeating-linear-gradient(-45deg,var(--color-border),var(--color-border)_1px,transparent_1px,transparent_6px)] before:opacity-50 md:min-h-[700px]"></div>
                                    </div>
                                    <div className="bg-muted dark:bg-background/50 border-border/50 mx-auto max-w-[900px] w-full translate-x-4 rounded-[2rem] border p-2 backdrop-blur-3xl [mask-image:linear-gradient(to_bottom,#000_50%,transparent_90%)] sm:translate-x-8">
                                        <div className="bg-background space-y-2 overflow-hidden rounded-[1.5rem] border p-2 shadow-xl dark:bg-white/5 dark:shadow-black dark:backdrop-blur-3xl relative h-[260px] sm:h-[420px] md:h-auto md:min-h-[400px]">
                                            <video 
                                                ref={videoRef}
                                                src="/seekter-demo.mp4"
                                                autoPlay
                                                loop
                                                muted
                                                playsInline
                                                preload="metadata"
                                                className="absolute inset-0 h-full w-full object-contain rounded-[1rem] relative z-10 md:static md:h-auto md:min-h-[400px] md:max-h-[700px]"
                                                style={{ display: 'block', width: '100%', height: 'auto' }}
                                                onError={(e) => {
                                                    console.error('Video error:', e);
                                                    const target = e.target as HTMLVideoElement;
                                                    if (target) {
                                                        console.error('Video src:', target.src);
                                                        console.error('Video networkState:', target.networkState);
                                                        console.error('Video readyState:', target.readyState);
                                                        console.error('Video error code:', target.error?.code);
                                                        console.error('Video error message:', target.error?.message);
                                                    }
                                                }}
                                                onLoadedMetadata={() => {
                                                    console.log('Video metadata loaded');
                                                }}
                                                onLoadedData={() => {
                                                    console.log('Video loaded successfully');
                                                    if (videoRef.current) {
                                                        videoRef.current.play().catch(console.error);
                                                    }
                                                }}
                                                onCanPlay={() => {
                                                    console.log('Video can play');
                                                    if (videoRef.current) {
                                                        videoRef.current.play().catch(console.error);
                                                    }
                                                }}
                                            >
                                                Your browser does not support the video tag.
                                            </video>
                                            <img 
                                                src="/seekter-mockdata.png" 
                                                alt="Seekter App Preview" 
                                                className="w-full h-auto object-contain rounded-[1rem] absolute inset-0 z-0"
                                                style={{ display: 'none' }}
                                                onError={(e) => {
                                                    console.error('Fallback image error:', e);
                                                }}
                                            />
                                        </div>
                                    </div>
                                    <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] mix-blend-overlay [background-size:16px_16px] [mask-image:radial-gradient(ellipse_50%_50%_at_50%_50%,#000_70%,transparent_100%)] dark:opacity-5"></div>
                                </div>
                            </AnimatedGroup>
                        </div>
                    </div>
                    </section>
                    <LogoCloud />
                    </div>
                    </TyndallEffect>
                </div>
                <FeaturesSection />
                <IntegrationsSection />
                <FindBusinessesSection />
                <NotEveryLeadSection />
                <Features11Section />
                <HomePricingSection />
                <CallToActionSection />
                <FooterSection />
                <section className="relative h-0 overflow-visible">
                    <GradualBlur
                        target="page"
                        position="bottom"
                        height="7rem"
                        strength={2}
                        divCount={5}
                        curve="bezier"
                        exponential
                        opacity={1}
                        animated={false}
                    />
                </section>
            </main>
        </>
    )
}

const AppComponent = () => {
    return (
        <div className="relative space-y-3 rounded-[1rem] bg-white/5 p-4">
            <div className="flex items-center gap-1.5 text-orange-400">
                <svg
                    className="size-5"
                    xmlns="http://www.w3.org/2000/svg"
                    width="1em"
                    height="1em"
                    viewBox="0 0 32 32">
                    <g fill="none">
                        <path
                            fill="#ff6723"
                            d="M26 19.34c0 6.1-5.05 11.005-11.15 10.641c-6.269-.374-10.56-6.403-9.752-12.705c.489-3.833 2.286-7.12 4.242-9.67c.34-.445.689 3.136 1.038 2.742c.35-.405 3.594-6.019 4.722-7.991a.694.694 0 0 1 1.028-.213C18.394 3.854 26 10.277 26 19.34"></path>
                        <path
                            fill="#ffb02e"
                            d="M23 21.851c0 4.042-3.519 7.291-7.799 7.144c-4.62-.156-7.788-4.384-7.11-8.739C9.07 14.012 15.48 10 15.48 10S23 14.707 23 21.851"></path>
                    </g>
                </svg>
                <div className="text-sm font-medium">Steps</div>
            </div>
            <div className="space-y-3">
                <div className="text-foreground border-b border-white/10 pb-3 text-sm font-medium">This year, you're walking more on average than you did in 2023.</div>
                <div className="space-y-3">
                    <div className="space-y-1">
                        <div className="space-x-1">
                            <span className="text-foreground align-baseline text-xl font-medium">8,081</span>
                            <span className="text-muted-foreground text-xs">Steps/day</span>
                        </div>
                        <div className="flex h-5 items-center rounded bg-gradient-to-l from-emerald-400 to-indigo-600 px-2 text-xs text-white">2024</div>
                    </div>
                    <div className="space-y-1">
                        <div className="space-x-1">
                            <span className="text-foreground align-baseline text-xl font-medium">5,412</span>
                            <span className="text-muted-foreground text-xs">Steps/day</span>
                        </div>
                        <div className="text-foreground bg-muted flex h-5 w-2/3 items-center rounded px-2 text-xs dark:bg-white/20">2023</div>
                    </div>
                </div>
            </div>
        </div>
    )
}
