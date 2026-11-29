import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { eventStatisticsKey, fanpageStatisticsService } from '../services/fanpageStatisticsService'

export const participationFilterLabels = {
  VALID_REGISTRATIONS: 'Đăng ký hợp lệ',
  ATTENDED: 'Đã điểm danh',
  COMPLETED: 'Đã hoàn thành',
  PENDING: 'Chưa điểm danh',
  WAITING_CONFIRM: 'Chờ duyệt minh chứng',
  ABSENTED: 'Vắng mặt',
}

interface EventParticipationStatsProps {
  fanpageId: string
  eventId: string
  recordedCount: number
  isLoadingAttendees: boolean
  isAttendeesError: boolean
  retryAttendees: () => void
  isStudentProof: boolean
  isClosed: boolean
  isPublished: boolean
}

export function EventParticipationStats({
  fanpageId,
  eventId,
  recordedCount,
  isLoadingAttendees,
  isAttendeesError,
  retryAttendees,
  isStudentProof,
  isClosed,
  isPublished,
}: EventParticipationStatsProps) {
  const queryKey = eventStatisticsKey(fanpageId, eventId)
  const refetchInterval = isPublished ? 30_000 : false
  const overview = useQuery({
    queryKey,
    queryFn: () => fanpageStatisticsService.getEventOverview(fanpageId, eventId),
    refetchInterval,
  })
  const funnel = useQuery({
    queryKey: [...queryKey, 'status-funnel'],
    queryFn: () => fanpageStatisticsService.getEventStatusFunnel(fanpageId, eventId),
    refetchInterval,
  })
  const { data: totals } = overview
  const { data: statuses } = funnel

  if (overview.isError || funnel.isError || isAttendeesError) {
    return (
      <section
        aria-label="Thống kê tham gia"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-4"
      >
        <p role="status" className="text-sm text-muted-foreground">
          Chưa tải được thống kê tham gia.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={overview.isFetching || funnel.isFetching}
          onClick={() => {
            if (overview.isError) void overview.refetch()
            if (funnel.isError) void funnel.refetch()
            if (isAttendeesError) retryAttendees()
          }}
        >
          Tải lại thống kê
        </Button>
      </section>
    )
  }

  if (!totals || !statuses || isLoadingAttendees) {
    return (
      <section
        aria-label="Thống kê tham gia"
        aria-busy="true"
        className="grid grid-cols-2 gap-3 md:grid-cols-4"
      >
        <span role="status" className="sr-only">
          Đang tải thống kê tham gia
        </span>
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-28 rounded-xl" />
        ))}
      </section>
    )
  }

  const validRegistrations = Math.max(0, totals.totalRegistrations - statuses.cancelledCount)
  const attended = totals.totalAttended + recordedCount
  const completed = statuses.completedCount + statuses.confirmedCount + recordedCount
  const lastMetric = isClosed ? 'ABSENTED' : isStudentProof ? 'WAITING_CONFIRM' : 'PENDING'
  const lastCount = isClosed
    ? statuses.absentCount
    : isStudentProof
      ? statuses.spendingConfirmCount
      : statuses.registeredCount
  const metrics = [
    { metric: 'VALID_REGISTRATIONS', count: validRegistrations, total: totals.capacity },
    { metric: 'ATTENDED', count: attended, total: validRegistrations },
    { metric: 'COMPLETED', count: completed, total: validRegistrations },
    { metric: lastMetric, count: lastCount, total: validRegistrations },
  ] as const

  return (
    <section aria-label="Thống kê tham gia" className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {metrics.map(({ metric, count, total }) => {
        const label = participationFilterLabels[metric]
        const percentage = total > 0 ? Math.round((count / total) * 100) : null
        const detail =
          metric === 'VALID_REGISTRATIONS'
            ? total > 0
              ? `/${total} chỗ`
              : 'Chưa có chỉ tiêu'
            : percentage === null
              ? 'Chưa có đăng ký'
              : `${percentage}% đăng ký hợp lệ`

        return (
          <article
            key={metric}
            aria-label={label}
            className="flex min-h-28 min-w-0 flex-col justify-between gap-2 rounded-xl border border-border bg-background p-3 md:p-4"
          >
            <h3 className="text-xs font-semibold text-muted-foreground">{label}</h3>
            <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-k2d text-2xl font-semibold leading-none tabular-nums text-foreground">
                {count}
              </span>
              <span className="text-xs font-normal text-muted-foreground">{detail}</span>
            </span>
            <span aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <span
                className="block h-full rounded-full bg-primary/70 transition-[width]"
                style={{ width: `${Math.min(100, percentage ?? 0)}%` }}
              />
            </span>
          </article>
        )
      })}
    </section>
  )
}
