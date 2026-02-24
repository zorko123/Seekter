'use client'
import Link from 'next/link'
import { Menu, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/theme-toggle'
import React from 'react'
import { cn } from '@/lib/utils'

const NAVBAR_BANNER_KEY = 'navbar_banner'

const menuItems = [
    { name: 'Features', href: '/#features' },
    { name: 'How it works', href: '/#how-it-works' },
    { name: 'Solution', href: '/#solution' },
    { name: 'Pricing', href: '/#pricing' },
    { name: 'Contact', href: '/contact-us' },
]

type NavbarBannerValue = {
    content?: string
    linkText?: string
    linkUrl?: string
    published?: boolean
}

export const HeroHeader = () => {
    const [menuState, setMenuState] = React.useState(false)
    const [isScrolled, setIsScrolled] = React.useState(false)
    const [banner, setBanner] = React.useState<NavbarBannerValue | null>(null)

    React.useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 50)
        }
        window.addEventListener('scroll', handleScroll)
        return () => window.removeEventListener('scroll', handleScroll)
    }, [])

    React.useEffect(() => {
        let cancelled = false
        fetch(`/api/site-settings?key=${NAVBAR_BANNER_KEY}`)
            .then((res) => res.ok ? res.json() : null)
            .then((data) => {
                if (cancelled) return
                const v = data?.value
                if (v && typeof v === 'object' && v.published && typeof v.content === 'string' && v.content.trim()) {
                    setBanner({
                        content: v.content.trim(),
                        linkText: typeof v.linkText === 'string' ? v.linkText.trim() : '',
                        linkUrl: typeof v.linkUrl === 'string' ? v.linkUrl.trim() : '',
                    })
                } else {
                    setBanner(null)
                }
            })
            .catch(() => { if (!cancelled) setBanner(null) })
        return () => { cancelled = true }
    }, [])

    return (
        <header>
            <nav
                data-state={menuState && 'active'}
                className="fixed z-20 w-full px-2">
                <div className={cn('mx-auto mt-2 max-w-6xl px-6 transition-all duration-300 lg:px-12', isScrolled && 'bg-background/50 max-w-4xl rounded-2xl border backdrop-blur-lg lg:px-5')}>
                    <div className="relative flex items-center justify-between gap-6 py-3 lg:py-4">
                        <div className="flex items-center justify-between w-full lg:w-auto">
                            <Link
                                href="/"
                                aria-label="home"
                                className="flex items-center space-x-1.5">
                                <img
                                    src="/Seekter-logo.svg"
                                    alt="Seekter Logo"
                                    className="block size-[30px] object-contain"
                                    width={30}
                                    height={30}
                                    loading="eager"
                                />
                                <span className="text-xl font-semibold text-foreground">Seekter</span>
                            </Link>

                            <div className="flex items-center gap-2 lg:hidden">
                                <ThemeToggle />
                                <button
                                    onClick={() => setMenuState(!menuState)}
                                    aria-label={menuState == true ? 'Close Menu' : 'Open Menu'}
                                    className="relative z-20 -m-2.5 block cursor-pointer p-2.5">
                                    <Menu className="in-data-[state=active]:rotate-180 in-data-[state=active]:scale-0 in-data-[state=active]:opacity-0 m-auto size-6 duration-200" />
                                    <X className="in-data-[state=active]:rotate-0 in-data-[state=active]:scale-100 in-data-[state=active]:opacity-100 absolute inset-0 m-auto size-6 -rotate-180 scale-0 opacity-0 duration-200" />
                                </button>
                            </div>
                        </div>

                        <div className="absolute inset-0 m-auto hidden size-fit lg:block">
                            <ul className="flex gap-8 text-sm">
                                {menuItems.map((item, index) => (
                                    <li key={index}>
                                        <Link
                                            href={item.href}
                                            className="text-muted-foreground hover:text-accent-foreground block duration-150">
                                            <span>{item.name}</span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="flex items-center gap-4">
                            <div className="bg-background in-data-[state=active]:block lg:in-data-[state=active]:flex hidden absolute top-full left-0 right-0 mt-2 mx-2 w-[calc(100%-1rem)] flex-wrap items-center justify-end space-y-8 rounded-3xl border p-6 shadow-2xl shadow-zinc-300/20 md:flex-nowrap lg:relative lg:top-auto lg:left-auto lg:right-auto lg:mt-0 lg:mx-0 lg:w-fit lg:m-0 lg:flex lg:gap-6 lg:space-y-0 lg:border-transparent lg:bg-transparent lg:p-0 lg:shadow-none dark:shadow-none dark:lg:bg-transparent z-10">
                                <div className="lg:hidden">
                                    <ul className="space-y-6 text-base">
                                        {menuItems.map((item, index) => (
                                            <li key={index}>
                                                <Link
                                                    href={item.href}
                                                    className="text-muted-foreground hover:text-accent-foreground block duration-150">
                                                    <span>{item.name}</span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                                <div className="flex w-full flex-col space-y-3 sm:flex-row sm:gap-3 sm:space-y-0 md:w-fit">
                                    <Button
                                        asChild
                                        variant="outline"
                                        size="sm"
                                        className={cn(isScrolled && 'lg:hidden')}>
                                        <Link href="/sign-in">
                                            <span>Login</span>
                                        </Link>
                                    </Button>
                                    <Button
                                        asChild
                                        size="sm"
                                        className={cn(isScrolled && 'lg:hidden')}>
                                        <Link href="/sign-up">
                                            <span>Sign Up</span>
                                        </Link>
                                    </Button>
                                    <Button
                                        asChild
                                        size="sm"
                                        className={cn('hidden', isScrolled && 'lg:inline-flex')}>
                                        <Link href="/sign-up">
                                            <span>Get Started</span>
                                        </Link>
                                    </Button>
                                </div>
                            </div>
                            <div className="hidden lg:block">
                                <ThemeToggle />
                            </div>
                        </div>
                    </div>
                    {banner?.content && (
                        <div className="w-full border-t border-border/50 py-1.5 text-center text-sm text-primary">
                            {banner.linkText && banner.linkUrl && banner.content.includes(banner.linkText) ? (() => {
                                const i = banner.content!.indexOf(banner.linkText!)
                                const before = banner.content!.slice(0, i)
                                const after = banner.content!.slice(i + banner.linkText!.length)
                                return (
                                    <>
                                        {before}
                                        <Link href={banner.linkUrl!} className="underline hover:no-underline" target="_blank" rel="noopener noreferrer">
                                            {banner.linkText}
                                        </Link>
                                        {after}
                                    </>
                                )
                            })() : (
                                banner.content
                            )}
                        </div>
                    )}
                </div>
            </nav>
        </header>
    )
}
