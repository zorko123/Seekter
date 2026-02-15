"use client"

import { useState, useEffect } from 'react'
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Legend, Tooltip } from 'recharts'
import { Skeleton } from '@/components/ui/skeleton'

interface MonthlyData {
  monthlyRevenue: { name: string; total: number }[]
  monthlySubscribers: { name: string; total: number }[]
}

interface DashboardOverviewProps {
  showTabsOnly?: boolean
  showChartOnly?: boolean
  activeChart?: 'revenue' | 'subscribers'
  onChartChange?: (chart: 'revenue' | 'subscribers') => void
}

export function DashboardOverview({ 
  showTabsOnly = false, 
  showChartOnly = false,
  activeChart: externalActiveChart,
  onChartChange
}: DashboardOverviewProps) {
  const [data, setData] = useState<MonthlyData | null>(null)
  const [loading, setLoading] = useState(true)
  const [internalActiveChart, setInternalActiveChart] = useState<'revenue' | 'subscribers'>('revenue')
  
  // Use external state if provided, otherwise use internal state
  const activeChart = externalActiveChart !== undefined ? externalActiveChart : internalActiveChart
  const setActiveChart = onChartChange || setInternalActiveChart

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch('/api/admin/dashboard/monthly-data')
        if (response.ok) {
          const monthlyData = await response.json()
          setData(monthlyData)
        } else {
          console.error('Failed to fetch monthly data')
        }
      } catch (error) {
        console.error('Error fetching monthly data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  const chartData = activeChart === 'revenue' 
    ? data?.monthlyRevenue || []
    : data?.monthlySubscribers || []

  const TabsComponent = (
    <div className="flex gap-2">
      <button
        onClick={() => setActiveChart('revenue')}
        className={`px-3 py-1 text-sm rounded-md transition-colors ${
          activeChart === 'revenue'
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-muted-foreground hover:bg-muted/80'
        }`}
      >
        Monthly Revenue
      </button>
      <button
        onClick={() => setActiveChart('subscribers')}
        className={`px-3 py-1 text-sm rounded-md transition-colors ${
          activeChart === 'subscribers'
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-muted-foreground hover:bg-muted/80'
        }`}
      >
        New Subscribers
      </button>
    </div>
  )

  const ChartComponent = (
    <ResponsiveContainer width='100%' height={350}>
      <BarChart data={chartData}>
        <XAxis
          dataKey='name'
          stroke='#888888'
          fontSize={12}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          direction='ltr'
          stroke='#888888'
          fontSize={12}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value) => activeChart === 'revenue' ? `$${value}` : `${value}`}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: 'hsl(var(--popover))',
            border: '1px solid hsl(var(--border))',
            borderRadius: '6px',
            padding: '8px 12px',
          }}
          labelStyle={{
            color: 'hsl(var(--popover-foreground))',
            marginBottom: '4px',
            fontWeight: 500,
          }}
          itemStyle={{
            color: 'hsl(var(--popover-foreground))',
          }}
          formatter={(value: number | undefined) => 
            activeChart === 'revenue' 
              ? [`$${(value ?? 0).toFixed(2)}`, 'total']
              : [`${value ?? 0}`, 'total']
          }
        />
        <Bar
          dataKey='total'
          fill='currentColor'
          radius={[4, 4, 0, 0]}
          className='fill-primary'
        />
      </BarChart>
    </ResponsiveContainer>
  )

  if (loading) {
    if (showTabsOnly) {
      return <div className="flex gap-2"><Skeleton className="h-8 w-32" /><Skeleton className="h-8 w-32" /></div>
    }
    if (showChartOnly) {
      return <Skeleton className="h-[350px] w-full" />
    }
    return <Skeleton className="h-[350px] w-full" />
  }

  if (showTabsOnly) {
    return TabsComponent
  }

  if (showChartOnly) {
    return ChartComponent
  }

  return (
    <div className="space-y-4">
      {TabsComponent}
      {ChartComponent}
    </div>
  )
}
