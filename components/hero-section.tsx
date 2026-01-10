'use client'

import React, { useRef, useEffect } from 'react'
import { Mail, SendHorizonal } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { TextEffect } from '@/components/ui/text-effect'
import { AnimatedGroup } from '@/components/ui/animated-group'
import { TyndallEffect } from '@/components/ui/tyndall-effect'
import { Particles } from '@/components/ui/particles'
import { HeroHeader } from './header'
import { LogoCloud } from './logo-cloud'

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
            <HeroHeader />

            <main className="overflow-hidden [--color-primary-foreground:var(--color-white)] [--color-primary:var(--color-green-600)]">
                <TyndallEffect 
                    streakColor="rgb(251, 146, 60)"
                    particles={<Particles count={60} color="rgb(251, 146, 60)" />}
                >
                    <section>
                        <div className="relative mx-auto max-w-6xl px-6 pb-20 pt-32 lg:pt-48">
                        <div className="relative z-10 mx-auto max-w-4xl text-center">
                            <TextEffect
                                preset="fade-in-blur"
                                speedSegment={0.3}
                                as="h1"
                                className="text-balance text-5xl font-medium md:text-6xl">
                                AI-Powered Lead Discovery
                            </TextEffect>
                            <TextEffect
                                per="line"
                                preset="fade-in-blur"
                                speedSegment={0.3}
                                delay={0.5}
                                as="p"
                                className="mx-auto mt-6 max-w-2xl text-pretty text-lg">
                                Join our waitlist to be among the first to discover high-quality leads and grow your business with intelligent lead generation.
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
                                className="mt-12">
                                <form
                                    onSubmit={async (e) => {
                                        e.preventDefault();
                                        const form = e.currentTarget;
                                        const emailInput = form.querySelector('input[type="email"]') as HTMLInputElement;
                                        const submitButton = form.querySelector('button[type="submit"]') as HTMLButtonElement;
                                        const email = emailInput?.value;
                                        
                                        if (email && typeof window !== 'undefined') {
                                            // Disable button during submission
                                            if (submitButton) {
                                                submitButton.disabled = true;
                                                const span = submitButton.querySelector('span');
                                                if (span) {
                                                    span.textContent = 'Joining...';
                                                } else {
                                                    submitButton.textContent = 'Joining...';
                                                }
                                            }
                                            
                                            try {
                                                const response = await fetch('/api/mailerlite/subscribe', {
                                                    method: 'POST',
                                                    headers: {
                                                        'Content-Type': 'application/json',
                                                    },
                                                    body: JSON.stringify({ email }),
                                                });
                                                
                                                const data = await response.json();
                                                
                                                if (response.ok) {
                                                    emailInput.value = '';
                                                    toast.success('Thank you for joining our waitlist!', {
                                                        description: 'We\'ll notify you when we launch.',
                                                        duration: 5000,
                                                    });
                                                } else {
                                                    console.error('Subscription error:', data.error);
                                                    toast.error('Something went wrong', {
                                                        description: 'Please try again later.',
                                                        duration: 5000,
                                                    });
                                                }
                                            } catch (error) {
                                                console.error('Subscription error:', error);
                                                toast.error('Something went wrong', {
                                                    description: 'Please try again later.',
                                                    duration: 5000,
                                                });
                                            } finally {
                                                // Re-enable button
                                                if (submitButton) {
                                                    submitButton.disabled = false;
                                                    const span = submitButton.querySelector('span');
                                                    if (span) {
                                                        span.textContent = 'Join Waitlist';
                                                    } else {
                                                        submitButton.textContent = 'Join Waitlist';
                                                    }
                                                }
                                            }
                                        }
                                    }}
                                    className="mx-auto max-w-sm">
                                    <div className="bg-background has-[input:focus]:ring-muted relative grid grid-cols-[1fr_auto] items-center rounded-[calc(var(--radius)+0.5rem)] border pr-2 shadow shadow-zinc-950/5 has-[input:focus]:ring-2">
                                        <Mail className="pointer-events-none absolute inset-y-0 left-4 my-auto size-4" />

                                        <input
                                            placeholder="Your email address"
                                            className="h-12 w-full bg-transparent pl-12 focus:outline-none"
                                            type="email"
                                            required
                                        />

                                        <div className="md:pr-1.5 lg:pr-0">
                                            <Button
                                                type="submit"
                                                aria-label="submit"
                                                size="sm"
                                                className="rounded-(--radius)">
                                                <span className="hidden md:block">Join Waitlist</span>
                                                <SendHorizonal
                                                    className="relative mx-auto size-5 md:hidden"
                                                    strokeWidth={2}
                                                />
                                            </Button>
                                        </div>
                                    </div>
                                </form>

                                <div
                                    aria-hidden
                                    className="bg-radial from-primary/50 dark:from-primary/25 relative mx-auto mt-32 max-w-7xl to-transparent to-55% text-left">
                                    <div className="bg-background border-border/50 absolute inset-0 mx-auto max-w-[900px] w-full -translate-x-3 -translate-y-12 rounded-[2rem] border p-2 [mask-image:linear-gradient(to_bottom,#000_50%,transparent_90%)] sm:-translate-x-6">
                                        <div className="relative h-[500px] md:h-[700px] overflow-hidden rounded-[1.5rem] border p-2 pb-12 before:absolute before:inset-0 before:bg-[repeating-linear-gradient(-45deg,var(--color-border),var(--color-border)_1px,transparent_1px,transparent_6px)] before:opacity-50"></div>
                                    </div>
                                    <div className="bg-muted dark:bg-background/50 border-border/50 mx-auto max-w-[900px] w-full translate-x-4 rounded-[2rem] border p-2 backdrop-blur-3xl [mask-image:linear-gradient(to_bottom,#000_50%,transparent_90%)] sm:translate-x-8">
                                        <div className="bg-background space-y-2 overflow-hidden rounded-[1.5rem] border p-2 shadow-xl dark:bg-white/5 dark:shadow-black dark:backdrop-blur-3xl relative">
                                            <video 
                                                ref={videoRef}
                                                src="/seekter-demo.mp4"
                                                autoPlay
                                                loop
                                                muted
                                                playsInline
                                                preload="metadata"
                                                className="w-full h-auto max-h-[700px] object-contain rounded-[1rem] relative z-10"
                                                style={{ display: 'block', width: '100%', height: 'auto', minHeight: '400px' }}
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
                </TyndallEffect>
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
