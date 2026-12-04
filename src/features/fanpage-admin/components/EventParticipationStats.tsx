import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/shared/utils/cn'
import { eventStatisticsKey, fanpageStatisticsService } from '../services/fanpageStatisticsService'
import type { EventStatus } from '../types/fanpageAdmin.types'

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
  eventStatus: EventStatus
}

function EventOutcomeBreakdown({
  total,
  completed,
  absent,
}: {
  total: number
  completed: number
  absent: number
}) {
  const unresolved = total - completed - absent
  if (total <= 0 || unresolved < 0) return null

  const outcomes = [
    { label: 'Hoàn thành', count: completed, color: 'bg-primary' },
    { label: 'Vắng mặt', count: absent, color: 'bg-amber-500 dark:bg-amber-400' },
    ...(unresolved > 0
      ? [{ label: 'Chưa có kết quả', count: unresolved, color: 'bg-slate-400 dark:bg-slate-500' }]
      : []),
  ]

  return (
    <section
      aria-label="Phân bổ kết quả"
      className="col-span-full flex flex-col gap-2.5 rounded-xl border border-border bg-background p-3 md:px-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-sm font-semibold">Phân bổ kết quả</h3>
        <p className="text-xs text-muted-foreground">
          {total.toLocaleString('vi-VN')} đăng ký hợp lệ
        </p>
      </div>
      <div aria-hidden="true" className="flex h-2.5 overflow-hidden rounded-full bg-muted">
        {outcomes.map(({ label, count, color }) =>
          count > 0 ? (
            <span key={label} className={color} style={{ width: `${(count / total) * 100}%` }} />
          ) : null
        )}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
        {outcomes.map(({ label, count, color }) => (
          <li key={label} className="flex items-baseline gap-1.5">
            <span aria-hidden="true" className={cn('h-2 w-2 shrink-0 rounded-sm', color)} />
            <span className="text-muted-foreground">{label}:</span>
            <span className="font-semibold tabular-nums">{count.toLocaleString('vi-VN')}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function EventParticipationStats({
  fanpageId,
  eventId,
  recordedCount,
  isLoadingAttendees,
  isAttendeesError,
  retryAttendees,
  isStudentProof,
  eventStatus,
}: EventParticipationStatsProps) {
  const queryKey = eventStatisticsKey(fanpageId, eventId)
  const refetchInterval = eventStatus === 'PUBLISHED' ? 30_000 : false
  const isClosed = eventStatus !== 'PUBLISHED' && eventStatus !== 'DRAFT'
  const hasFinalOutcome = eventStatus === 'COMPLETED' || eventStatus === 'CLOSED'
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
          <Skeleton key={index} className="h-24 rounded-xl" />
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
    { metric: 'VALID_REGISTRATIONS', count: validRegistrations },
    { metric: 'ATTENDED', count: attended },
    { metric: 'COMPLETED', count: completed },
    { metric: lastMetric, count: lastCount },
  ] as const
  const hasCapacity = totals.capacity > 0
  const occupancy = hasCapacity ? Math.round((validRegistrations / totals.capacity) * 100) : 0
  const progress = Math.min(100, occupancy)

  return (
    <section aria-label="Thống kê tham gia" className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {metrics.map(({ metric, count }) => {
        const label =
          metric === 'ATTENDED' && isStudentProof
            ? 'Đã ghi nhận tham gia'
            : participationFilterLabels[metric]
        const isRegistration = metric === 'VALID_REGISTRATIONS'
        const needsAttention = metric === lastMetric && count > 0
        const percentage =
          !isRegistration && validRegistrations > 0
            ? Math.round((count / validRegistrations) * 100)
            : null

        return (
          <article
            key={metric}
            aria-label={label}
            className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3 md:px-4"
          >
            <h3 className="text-xs font-semibold leading-4 text-muted-foreground">{label}</h3>
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span
                className={cn(
                  'font-k2d text-2xl font-semibold leading-none tabular-nums text-foreground',
                  needsAttention && 'text-amber-900 dark:text-amber-200'
                )}
              >
                {count.toLocaleString('vi-VN')}
              </span>{' '}
              <span className="text-xs text-muted-foreground">
                {isRegistration && hasCapacity
                  ? `/ ${totals.capacity.toLocaleString('vi-VN')} chỗ`
                  : 'người'}
              </span>
            </div>
            {isRegistration &&
              (hasCapacity ? (
                <div className="flex items-center gap-2">
                  <div
                    role="progressbar"
                    aria-label="Mức lấp đầy chỉ tiêu"
                    aria-valuenow={progress}
                    aria-valuetext={`${count.toLocaleString('vi-VN')} trên ${totals.capacity.toLocaleString('vi-VN')} chỗ`}
                    className="h-1 min-w-4 flex-1 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className="h-full rounded-full bg-primary/70 transition-[width]"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {occupancy}% chỉ tiêu
                  </span>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Chưa có chỉ tiêu</p>
              ))}
            {percentage !== null && (
              <p className="text-xs text-muted-foreground">{percentage}% đăng ký hợp lệ</p>
            )}
          </article>
        )
      })}
      {hasFinalOutcome && (
        <EventOutcomeBreakdown
          total={validRegistrations}
          completed={completed}
          absent={statuses.absentCount}
        />
      )}
    </section>
  )
}
