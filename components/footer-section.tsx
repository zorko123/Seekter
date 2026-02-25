'use client'

import Link from 'next/link'

const links = [
  { title: 'Features', href: '/#features' },
  { title: 'How it works', href: '/#how-it-works' },
  { title: 'Solution', href: '/#solution' },
  { title: 'Pricing', href: '/#pricing' },
  { title: 'Blog', href: '/blog' },
  { title: 'Contact', href: '/contact-us' },
  { title: 'Affiliate', href: '/affiliate' },
]

export default function FooterSection() {
  return (
    <footer className="bg-background py-16 pb-24 md:py-32">
      <div className="mx-auto max-w-5xl px-6">
        <Link
          href="/"
          aria-label="Go home"
          className="mx-auto flex size-fit items-center gap-1.5"
        >
          <img
            src="/Seekter-logo.svg"
            alt="Seekter"
            width={30}
            height={30}
            className="object-contain"
          />
          <span className="text-foreground text-lg font-semibold">Seekter</span>
        </Link>

        <div className="my-8 flex flex-wrap justify-center gap-6 text-sm">
          {links.map((link) => (
            <Link
              key={link.href + link.title}
              href={link.href}
              className="text-muted-foreground hover:text-primary block duration-150"
            >
              <span>{link.title}</span>
            </Link>
          ))}
        </div>

        <span className="text-muted-foreground block text-center text-sm">
          © {new Date().getFullYear()} Seekter. All rights reserved.
        </span>

        <a
          href="https://fazier.com/launches/seekter.co"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 flex justify-center"
          aria-label="Featured on Fazier"
        >
          <img
            src="https://fazier.com/api/v1//public/badges/launch_badges.svg?badge_type=featured&theme=light"
            width={250}
            alt="Fazier badge"
          />
        </a>
      </div>
    </footer>
  )
}
