"use client"

import { SidebarTrigger } from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"
import { cn } from "@/lib/utils"

interface AppHeaderProps {
  title: string
  subtitle?: string
  action?: React.ReactNode
  className?: string
}

export function AppHeader({ title, subtitle, action, className }: AppHeaderProps) {
  return (
    <header
      className={cn(
        "flex h-16 shrink-0 items-center gap-4 border-b border-border bg-background px-4 md:px-6",
        className
      )}
    >
      <SidebarTrigger />
      <div className="flex flex-1 items-center justify-between">
        <div className="flex flex-col">
          <h1 className="text-lg font-semibold">{title}</h1>
          {subtitle && (
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {action && <div>{action}</div>}
        </div>
      </div>
    </header>
  )
}

