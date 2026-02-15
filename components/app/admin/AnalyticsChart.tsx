"use client"

import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts'

interface AnalyticsChartProps {
  data: { date: string; visitors: number }[]
}

export function AnalyticsChart({ data }: AnalyticsChartProps) {
  // Format data for chart - convert dates to readable format
  const chartData = data.map((item) => {
    const date = new Date(item.date)
    const month = date.toLocaleDateString('en-US', { month: 'short' })
    const day = date.getDate()
    return {
      name: `${month} ${day}`,
      visitors: item.visitors,
    }
  })

  // If no data, show empty chart
  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-muted-foreground">
        No visitor data available
      </div>
    )
  }

  return (
    <ResponsiveContainer width='100%' height={300}>
      <AreaChart data={chartData}>
        <XAxis
          dataKey='name'
          stroke='#888888'
          fontSize={12}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke='#888888'
          fontSize={12}
          tickLine={false}
          axisLine={false}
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
        />
        <Area
          type='monotone'
          dataKey='visitors'
          stroke='currentColor'
          className='text-primary'
          fill='currentColor'
          fillOpacity={0.15}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
