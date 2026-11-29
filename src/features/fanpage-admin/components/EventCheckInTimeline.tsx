import { useId, useState, useSyncExternalStore } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { EChartsOption } from 'echarts'
import { ChartColumn, ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EChartsReact } from '@/components/ui/EChartsReact'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/shared/utils/cn'
import { eventStatisticsKey, fanpageStatisticsService } from '../services/fanpageStatisticsService'

interface TimelineProps {
  fanpageId: string
  eventId: string
  isPublished: boolean
}

const quarterHour = 15 * 60 * 1000

function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

function CheckInTimelineChart({ fanpageId, eventId, isPublished }: TimelineProps) {
  const query = useQuery({
    queryKey: [...eventStatisticsKey(fanpageId, eventId), 'timeline'],
    queryFn: () => fanpageStatisticsService.getEventCheckInTimeline(fanpageId, eventId),
    refetchInterval: isPublished ? 30_000 : false,
  })
  const dark = useSyncExternalStore(
    subscribeTheme,
    () => document.documentElement.classList.contains('dark'),
    () => false
  )

  if (query.isError) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 p-4">
        <p role="status" className="text-sm text-muted-foreground">
          Chưa tải được biểu đồ check-in.
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          Tải lại biểu đồ
        </Button>
      </div>
    )
  }

  if (!query.data) {
    return <Skeleton role="status" aria-label="Đang tải biểu đồ check-in" className="m-4 h-48" />
  }

  if (query.data.length === 0) {
    return <p className="p-4 text-sm text-muted-foreground">Chưa có lượt check-in.</p>
  }

  // The API returns database clock labels without an offset. Use UTC only as
  // the chart coordinate system so the browser displays the same clock labels.
  const points = query.data.map(({ timeSlot, checkInCount }): [number, number] => [
    Date.parse(`${timeSlot.replace(' ', 'T')}:00Z`),
    checkInCount,
  ])
  const first = points[0][0]
  const last = points[points.length - 1][0]
  const sameDay = query.data[0].timeSlot.slice(0, 10) === query.data.at(-1)?.timeSlot.slice(0, 10)
  const labelColor = dark ? '#CBD5E1' : '#475569'
  const lineColor = dark ? '#334155' : '#E2E8F0'
  const option: EChartsOption = {
    useUTC: true,
    aria: { enabled: true },
    grid: { left: 32, right: 20, top: 16, bottom: sameDay ? 28 : 42 },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'line', snap: true },
      valueFormatter: (value) => `${value} lượt`,
      confine: true,
    },
    xAxis: {
      type: 'time',
      min: first - quarterHour / 2,
      max: Math.max(last, first + quarterHour) + quarterHour / 2,
      axisLabel: {
        formatter: sameDay ? '{HH}:{mm}' : '{dd}/{MM}\n{HH}:{mm}',
        hideOverlap: true,
        color: labelColor,
      },
      axisLine: { lineStyle: { color: lineColor } },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: {
        color: labelColor,
        formatter: (value: number) => value.toLocaleString('vi-VN', { notation: 'compact' }),
      },
      splitLine: { lineStyle: { color: lineColor } },
    },
    series: [
      {
        type: 'bar',
        name: 'Check-in',
        data: points,
        encode: { x: 0, y: 1, tooltip: [1] },
        barMaxWidth: 26,
        itemStyle: { color: dark ? '#60A5FA' : '#1B4B8A', borderRadius: [4, 4, 0, 0] },
      },
    ],
  }

  return (
    <div className="min-w-0 px-3 pb-2 pt-3 sm:px-5">
      <p className="text-xs text-muted-foreground">Số lượt check-in mỗi 15 phút</p>
      <EChartsReact option={option} className="h-52 w-full sm:h-60" style={{}} />
    </div>
  )
}

export function EventCheckInTimeline(props: TimelineProps) {
  const [open, setOpen] = useState(false)
  const panelId = useId()

  return (
    <div className="min-w-0 rounded-xl border border-border bg-background">
      <Button
        type="button"
        variant="ghost"
        className="h-11 w-full justify-start gap-2 px-3 sm:px-4"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        <ChartColumn aria-hidden="true" className="h-4 w-4 text-primary" />
        Biểu đồ check-in
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'ml-auto h-4 w-4 text-muted-foreground transition-transform',
            open && 'rotate-180'
          )}
        />
      </Button>
      <div id={panelId} hidden={!open} className="border-t border-border">
        {open && <CheckInTimelineChart {...props} />}
      </div>
    </div>
  )
}
