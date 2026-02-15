"use client"

import { useState, useEffect } from 'react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { AnalyticsChart } from './AnalyticsChart'

function SimpleBarList({
  items,
  valueFormatter,
  barClass,
}: {
  items: { name: string; value: number }[]
  valueFormatter: (n: number) => string
  barClass: string
}) {
  const max = Math.max(...items.map((i) => i.value), 1)
  return (
    <ul className='space-y-3'>
      {items.map((i) => {
        const width = `${Math.round((i.value / max) * 100)}%`
        return (
          <li key={i.name} className='flex items-center justify-between gap-3'>
            <div className='min-w-0 flex-1'>
              <div className='mb-1 truncate text-xs text-muted-foreground'>
                {i.name}
              </div>
              <div className='h-2.5 w-full rounded-full bg-muted'>
                <div
                  className={`h-2.5 rounded-full ${barClass}`}
                  style={{ width }}
                />
              </div>
            </div>
            <div className='ps-2 text-xs font-medium tabular-nums'>
              {valueFormatter(i.value)}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

interface AnalyticsData {
  totalVisitors: number
  dailyActiveUsers: number
  totalClicks: number
  sessions: number
  avgSessionFormatted: string
  referrers: { name: string; value: number }[]
  topAffiliates: { code: string; count: number }[]
  visitorsData: { date: string; visitors: number }[]
  error?: string
}

export function Analytics() {
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState<'7d' | '30d' | '3m'>('7d')

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(`/api/admin/dashboard/analytics?period=${period}`)
        const analyticsData = await response.json()
        
        if (response.ok) {
          setData(analyticsData)
        } else {
          // Handle error response
          setData({
            totalVisitors: 0,
            dailyActiveUsers: 0,
            totalClicks: 0,
            sessions: 0,
            avgSessionFormatted: "0m 0s",
            referrers: [],
            topAffiliates: [],
            visitorsData: [],
            error: analyticsData.message || "Failed to fetch analytics data",
          })
        }
      } catch (error) {
        console.error('Error fetching analytics data:', error)
        setData({
          totalVisitors: 0,
          dailyActiveUsers: 0,
          totalClicks: 0,
          sessions: 0,
          avgSessionFormatted: "0m 0s",
          referrers: [],
          topAffiliates: [],
          visitorsData: [],
          error: "Failed to connect to analytics service",
        })
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [period])

  return (
    <div className='space-y-4'>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Total Visitors</CardTitle>
              <CardDescription>Total for the last {period === '7d' ? '7 days' : period === '30d' ? '30 days' : '3 months'}</CardDescription>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setPeriod('3m')}
                className={`px-3 py-1 text-sm rounded-md transition-colors ${
                  period === '3m'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}
              >
                Last 3 months
              </button>
              <button
                onClick={() => setPeriod('30d')}
                className={`px-3 py-1 text-sm rounded-md transition-colors ${
                  period === '30d'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}
              >
                Last 30 days
              </button>
              <button
                onClick={() => setPeriod('7d')}
                className={`px-3 py-1 text-sm rounded-md transition-colors ${
                  period === '7d'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }`}
              >
                Last 7 days
              </button>
            </div>
          </div>
        </CardHeader>
        <CardContent className='px-6'>
          {loading ? (
            <Skeleton className="h-[300px] w-full" />
          ) : (
            <AnalyticsChart data={data?.visitorsData || []} />
          )}
        </CardContent>
      </Card>
      <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
        <Card>
          <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
            <CardTitle className='text-sm font-medium'>Daily Active Users</CardTitle>
            <svg
              xmlns='http://www.w3.org/2000/svg'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeLinecap='round'
              strokeLinejoin='round'
              strokeWidth='2'
              className='h-4 w-4 text-muted-foreground'
            >
              <circle cx='12' cy='7' r='4' />
              <path d='M6 21v-2a6 6 0 0 1 12 0v2' />
            </svg>
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold'>
              {loading ? <Skeleton className="h-8 w-16" /> : (data?.dailyActiveUsers || 0)}
            </div>
            <p className='text-xs text-muted-foreground'>Active in selected period</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
            <CardTitle className='text-sm font-medium'>Total Visitors</CardTitle>
            <svg
              xmlns='http://www.w3.org/2000/svg'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeLinecap='round'
              strokeLinejoin='round'
              strokeWidth='2'
              className='h-4 w-4 text-muted-foreground'
            >
              <circle cx='12' cy='7' r='4' />
              <path d='M6 21v-2a6 6 0 0 1 12 0v2' />
            </svg>
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold'>
              {loading ? <Skeleton className="h-8 w-16" /> : (data?.totalVisitors || 0).toLocaleString()}
            </div>
            <p className='text-xs text-muted-foreground'>Total visitors in selected period</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
            <CardTitle className='text-sm font-medium'>Total Clicks</CardTitle>
            <svg
              xmlns='http://www.w3.org/2000/svg'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeLinecap='round'
              strokeLinejoin='round'
              strokeWidth='2'
              className='h-4 w-4 text-muted-foreground'
            >
              <path d='M3 3v18h18' />
              <path d='M7 15l4-4 4 4 4-6' />
            </svg>
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold'>
              {loading ? <Skeleton className="h-8 w-16" /> : (data?.totalClicks || 0).toLocaleString()}
            </div>
            <p className='text-xs text-muted-foreground'>Page views in selected period</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
            <CardTitle className='text-sm font-medium'>Avg. Session</CardTitle>
            <svg
              xmlns='http://www.w3.org/2000/svg'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeLinecap='round'
              strokeLinejoin='round'
              strokeWidth='2'
              className='h-4 w-4 text-muted-foreground'
            >
              <circle cx='12' cy='12' r='10' />
              <path d='M12 6v6l4 2' />
            </svg>
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold'>
              {loading ? <Skeleton className="h-8 w-16" /> : (data?.avgSessionFormatted || "0m 0s")}
            </div>
            <p className='text-xs text-muted-foreground'>Average session duration</p>
          </CardContent>
        </Card>
      </div>
      <div className='grid grid-cols-1 gap-4 lg:grid-cols-7'>
        <Card className='col-span-1 lg:col-span-4'>
          <CardHeader>
            <CardTitle>Referrers</CardTitle>
            <CardDescription>Top sources driving traffic</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : data?.error ? (
              <div className="text-sm text-muted-foreground py-4">
                {data.error}
              </div>
            ) : (
              <SimpleBarList
                items={data?.referrers || []}
                barClass='bg-primary'
                valueFormatter={(n) => `${n}`}
              />
            )}
          </CardContent>
        </Card>
        <Card className='col-span-1 lg:col-span-3'>
          <CardHeader>
            <CardTitle>Top Affiliate Codes</CardTitle>
            <CardDescription>Number of paying subscribers per affiliate code</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <SimpleBarList
                items={
                  data?.topAffiliates.map((affiliate) => ({
                    name: affiliate.code,
                    value: affiliate.count,
                  })) || []
                }
                barClass='bg-primary'
                valueFormatter={(n) => `${n} subscribers`}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
