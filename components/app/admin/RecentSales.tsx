"use client"

import { useState, useEffect } from 'react'
import { Skeleton } from '@/components/ui/skeleton'

interface Subscriber {
  name: string
  email: string
  amount: number
  amountLabel?: string
  isUpgradeDifference?: boolean
  subscriptionType: string
  billingInterval: string
  subscribedAt: string
}

export function RecentSales() {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchSubscribers = async () => {
      try {
        const response = await fetch('/api/admin/dashboard/recent-subscribers')
        if (response.ok) {
          const data = await response.json()
          setSubscribers(data.subscribers || [])
        } else {
          console.error('Failed to fetch recent subscribers')
        }
      } catch (error) {
        console.error('Error fetching recent subscribers:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchSubscribers()
    
    // Refresh every 30 seconds for real-time updates
    const interval = setInterval(fetchSubscribers, 30000)
    return () => clearInterval(interval)
  }, [])

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  }

  if (loading) {
    return (
      <div className='space-y-8'>
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className='flex items-center gap-4'>
            <Skeleton className='h-9 w-full' />
          </div>
        ))}
      </div>
    )
  }

  if (subscribers.length === 0) {
    return (
      <div className='text-center text-muted-foreground py-8'>
        No recent subscribers
      </div>
    )
  }

  return (
    <div className='space-y-6'>
      {subscribers.map((subscriber, index) => (
        <div key={index} className='flex flex-1 flex-wrap items-center justify-between'>
          <div className='space-y-1'>
            <p className='text-sm leading-none font-medium'>{subscriber.name}</p>
            <p className='text-sm text-muted-foreground'>
              {subscriber.email}
            </p>
          </div>
          <div className='font-medium'>
            {subscriber.amountLabel ?? formatCurrency(subscriber.amount)}
          </div>
        </div>
      ))}
    </div>
  )
}
