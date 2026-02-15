"use client"

import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { AppSidebar } from "./AppSidebar"
import { AppHeader } from "./AppHeader"

interface AppShellProps {
  children: React.ReactNode
  header?: {
    title: string
    subtitle?: string
    action?: React.ReactNode
  }
}

export function AppShell({ children, header }: AppShellProps) {
  return (
    <SidebarProvider defaultOpen={true}>
      <AppSidebar />
      <SidebarInset className="flex h-screen flex-col overflow-hidden">
        {header && (
          <AppHeader
            title={header.title}
            subtitle={header.subtitle}
            action={header.action}
          />
        )}
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto overflow-x-hidden">
            {children}
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

