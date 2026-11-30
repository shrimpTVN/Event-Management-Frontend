import { Tooltip } from '@/components/ui/tooltip'
import React, { forwardRef, useMemo, useState } from 'react'
import { Link, useInRouterContext } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  format,
  addDays,
  addMonths,
  subMonths,
  differenceInCalendarDays,
  startOfDay,
  startOfMonth,
  startOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
} from 'date-fns'
import {
  type RegisteredEventItem,
  normalizeHistoryStatus,
  parseEventDate,
} from '@/features/registration-history'

export interface EventCalendarWidgetProps {
  registeredEvents?: RegisteredEventItem[]
  selectedDate?: Date
  onSelectDate?: (date: Date) => void
  initialMonth?: Date
  className?: string
}

type DotTone = 'upcoming' | 'completed' | 'past'

function getDayDotTone(events: RegisteredEventItem[], dayDate: Date, todayStart: Date): DotTone {
  if (dayDate >= todayStart) return 'upcoming'
  const hasCompleted = events.some((e) => normalizeHistoryStatus(e.status) === 'COMPLETED')
  return hasCompleted ? 'completed' : 'past'
}

function getCountdownBadge(
  eventDate: Date,
  todayStart: Date
): { label: string; className: string } | null {
  const diff = differenceInCalendarDays(eventDate, todayStart)
  if (diff === 0) {
    return {
      label: 'Hôm nay',
      className: 'bg-primary/15 text-primary dark:bg-primary/25 dark:text-sky-300',
    }
  }
  if (diff === 1) {
    return {
      label: 'Ngày mai',
      className: 'bg-amber-500/15 text-amber-700 dark:bg-amber-400/20 dark:text-amber-300',
    }
  }
  if (diff > 1 && diff <= 7) {
    return {
      label: `Còn ${diff} ngày`,
      className: 'bg-sky-500/10 text-[#1F5CA9] dark:bg-sky-400/15 dark:text-sky-300',
    }
  }
  return null
}

function formatEventTimeOnly(event: RegisteredEventItem): string {
  if (event.timeHappen) {
    const match = event.timeHappen.match(/(\d{1,2})\s*[h:]\s*(\d{2})/i)
    if (match) {
      return `${match[1].padStart(2, '0')}:${match[2]}`
    }
  }

  const eventDate = parseEventDate(event)
  if (eventDate) {
    const rawIso = event.startsAt || event.dateHappen || ''
    if (/T\d{2}:\d{2}/.test(rawIso)) {
      return format(eventDate, 'HH:mm')
    }
  }

  return ''
}

function formatEventTimeHint(event: RegisteredEventItem, includeDate: boolean): string {
  const eventDate = parseEventDate(event)
  const time = formatEventTimeOnly(event)

  if (includeDate && eventDate) {
    const dateLabel = format(eventDate, 'dd/MM')
    return time ? `${dateLabel} · ${time}` : dateLabel
  }

  if (time && event.location) {
    return `${time} · ${event.location}`
  }
  return time || event.location || 'Đã đăng ký'
}

function buildAgendaTooltip(event: RegisteredEventItem, title: string): React.ReactNode {
  const detail = formatEventTimeHint(event, false)
  if (!detail || detail === 'Đã đăng ký') {
    return title
  }
  return (
    <div className="max-w-[250px] flex flex-col gap-0.5">
      <p className="text-xs font-medium leading-snug text-foreground">{title}</p>
      <p className="text-[11px] leading-snug text-muted-foreground">{detail}</p>
    </div>
  )
}

function buildDayTooltip(
  events: RegisteredEventItem[],
  dayDate: Date,
  todayStart: Date
): React.ReactNode {
  if (events.length === 1) {
    const event = events[0]
    const title = event.title || event.eventName || 'Sự kiện đã đăng ký'
    const subline = formatEventTimeHint(event, false)
    return (
      <div className="max-w-[240px] flex flex-col gap-0.5">
        <p className="text-xs font-medium leading-snug text-foreground">{title}</p>
        {subline && subline !== 'Đã đăng ký' && (
          <p className="text-[11px] leading-snug text-muted-foreground">{subline}</p>
        )}
      </div>
    )
  }

  return (
    <div className="max-w-[260px] flex flex-col gap-1.5">
      <div className="text-[11px] font-semibold text-muted-foreground border-b border-border/60 pb-1">
        Ngày {format(dayDate, 'dd/MM')} · {events.length} sự kiện
      </div>
      <ul className="flex flex-col gap-1.5">
        {events.map((event) => {
          const title = event.title || event.eventName || 'Sự kiện đã đăng ký'
          const time = formatEventTimeOnly(event)
          const itemTone = getDayDotTone([event], startOfDay(dayDate), todayStart)
          const dotClass =
            itemTone === 'upcoming'
              ? 'bg-[#008CCC] dark:bg-sky-400'
              : itemTone === 'completed'
                ? 'bg-emerald-500 dark:bg-emerald-400'
                : 'bg-slate-400 dark:bg-slate-500'

          return (
            <li key={event.id} className="flex items-start gap-2">
              <span className={`mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 ${dotClass}`} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium leading-snug text-foreground">{title}</p>
                {time && (
                  <p className="text-[11px] leading-tight text-muted-foreground mt-0.5">{time}</p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

interface AgendaLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string
  inRouter: boolean
}

const AgendaLink = forwardRef<HTMLAnchorElement, AgendaLinkProps>(function AgendaLink(
  { to, inRouter, className, children, ...rest },
  ref
) {
  return inRouter ? (
    <Link ref={ref} to={to} className={className} {...rest}>
      {children}
    </Link>
  ) : (
    <a ref={ref} href={to} className={className} {...rest}>
      {children}
    </a>
  )
})

const WEEKDAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

export const EventCalendarWidget: React.FC<EventCalendarWidgetProps> = ({
  registeredEvents = [],
  selectedDate: propSelectedDate,
  onSelectDate,
  initialMonth,
  className = '',
}) => {
  const inRouter = useInRouterContext()

  // Mặc định lấy theo tháng và ngày hiện tại thực tế (today)
  const [currentMonth, setCurrentMonth] = useState<Date>(
    () => initialMonth || startOfMonth(new Date())
  )
  const [internalSelectedDate, setInternalSelectedDate] = useState<Date>(
    () => propSelectedDate || new Date()
  )

  const selectedDate = propSelectedDate || internalSelectedDate
  const today = new Date()
  const todayStart = startOfDay(today)

  const handleDateClick = (dayDate: Date, inCurrentMonth: boolean) => {
    setInternalSelectedDate(dayDate)
    onSelectDate?.(dayDate)
    if (!inCurrentMonth) {
      setCurrentMonth(startOfMonth(dayDate))
    }
  }

  const handlePrevMonth = () => setCurrentMonth((prev) => subMonths(prev, 1))
  const handleNextMonth = () => setCurrentMonth((prev) => addMonths(prev, 1))
  const handleJumpToToday = () => {
    const now = new Date()
    setCurrentMonth(startOfMonth(now))
    setInternalSelectedDate(now)
    onSelectDate?.(now)
  }

  // Filter out cancelled events to only count valid registered events
  const validRegistrations = useMemo(() => {
    if (!Array.isArray(registeredEvents)) return []
    return registeredEvents.filter((e) => {
      const status = normalizeHistoryStatus(e.status)
      return status !== 'CANCELLED'
    })
  }, [registeredEvents])

  // Map each day to registered events occurring on that day
  const eventsByDay = useMemo(() => {
    const map = new Map<string, RegisteredEventItem[]>()
    validRegistrations.forEach((event) => {
      const eventDate = parseEventDate(event)
      if (eventDate) {
        const key = format(eventDate, 'yyyy-MM-dd')
        const existing = map.get(key) || []
        existing.push(event)
        map.set(key, existing)
      }
    })
    return map
  }, [validRegistrations])

  const selectedDateKey = format(selectedDate, 'yyyy-MM-dd')
  const selectedDayEvents = eventsByDay.get(selectedDateKey) || []

  const upcomingEvents = useMemo(() => {
    const dayStart = startOfDay(new Date())
    return validRegistrations
      .map((event) => ({ event, eventDate: parseEventDate(event) }))
      .filter(
        (item): item is { event: RegisteredEventItem; eventDate: Date } =>
          item.eventDate !== null && item.eventDate >= dayStart
      )
      .sort((a, b) => a.eventDate.getTime() - b.eventDate.getTime())
      .slice(0, 2)
  }, [validRegistrations])

  const showTodayButton = !isSameMonth(currentMonth, today) || !isToday(selectedDate)

  // Compute fixed 6-week (42-day) grid starting on Monday so height never changes across months
  const monthStart = startOfMonth(currentMonth)
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 })
  const calendarEnd = addDays(calendarStart, 41)
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd })

  return (
    <div
      className={`rounded-2xl border border-[#E2E8F0] dark:border-border/60 bg-white dark:bg-card shadow-xs p-3.5 flex flex-col gap-2.5 font-sans select-none transition-all ${className}`}
    >
      {/* Month navigation */}
      <div className="flex h-6 items-center justify-between gap-1 px-0.5">
        <span className="whitespace-nowrap shrink-0 text-xs font-semibold text-[#111827] dark:text-foreground">
          Tháng {format(currentMonth, 'M, yyyy')}
        </span>
        <div className="flex items-center gap-0.5 text-[#9CA3AF] shrink-0">
          {showTodayButton && (
            <button
              type="button"
              onClick={handleJumpToToday}
              className="h-6 inline-flex items-center text-[11px] font-medium px-1.5 rounded-md text-primary hover:bg-primary/10 transition-colors cursor-pointer"
            >
              Hôm nay
            </button>
          )}
          <Tooltip content="Tháng trước" delayMs={600} hideDelayMs={80}>
            <button
              type="button"
              onClick={handlePrevMonth}
              className="h-6 w-6 inline-flex items-center justify-center rounded-lg hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
              aria-label="Tháng trước"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          <Tooltip content="Tháng sau" delayMs={600} hideDelayMs={80}>
            <button
              type="button"
              onClick={handleNextMonth}
              className="h-6 w-6 inline-flex items-center justify-center rounded-lg hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
              aria-label="Tháng sau"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
        </div>
      </div>

      {/* Weekday Column Headers (T2 đến CN) */}
      <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-muted-foreground">
        {WEEKDAY_HEADERS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>

      {/* Days Grid */}
      <div
        data-testid="calendar-days-grid"
        className="grid grid-cols-7 grid-rows-[repeat(6,2rem)] gap-y-1 text-center text-xs"
      >
        {calendarDays.map((dayDate, idx) => {
          const inCurrentMonth = isSameMonth(dayDate, currentMonth)
          const isSelected = isSameDay(dayDate, selectedDate)
          const isCurrentDay = isToday(dayDate)
          const dayNum = dayDate.getDate()

          const dateKey = format(dayDate, 'yyyy-MM-dd')
          const eventsOnThisDay = eventsByDay.get(dateKey) || []
          const hasAnyEvent = eventsOnThisDay.length > 0
          const dotTone = hasAnyEvent ? getDayDotTone(eventsOnThisDay, dayDate, todayStart) : null

          const dotColorClass = !inCurrentMonth
            ? dotTone === 'upcoming'
              ? 'bg-[#008CCC]/45 dark:bg-sky-400/45'
              : 'bg-muted-foreground/30'
            : dotTone === 'upcoming'
              ? 'bg-[#008CCC] dark:bg-sky-400'
              : dotTone === 'completed'
                ? 'bg-emerald-500/80 dark:bg-emerald-400/80'
                : 'bg-slate-400/75 dark:bg-slate-500/75'

          const cellColorClass = isSelected
            ? 'bg-[#DCEAF8] dark:bg-primary/25 text-[#1B406F] dark:text-sky-200 font-bold'
            : inCurrentMonth
              ? isCurrentDay
                ? 'text-primary font-bold ring-1 ring-primary/45 dark:ring-primary/60'
                : 'text-[#374151] dark:text-foreground hover:bg-muted/70 font-medium'
              : 'text-[#9CA3AF]/45 hover:text-[#9CA3AF]/75'

          const dayTooltipContent = hasAnyEvent
            ? buildDayTooltip(eventsOnThisDay, dayDate, todayStart)
            : undefined

          return (
            <Tooltip content={dayTooltipContent} delayMs={600} hideDelayMs={80} key={idx}>
              <button
                type="button"
                onClick={() => handleDateClick(dayDate, inCurrentMonth)}
                className={`relative flex flex-col items-center justify-center h-8 rounded-lg transition-colors cursor-pointer ${cellColorClass}`}
              >
                <span>{dayNum}</span>
                {hasAnyEvent && dotTone && (
                  <span
                    data-testid={
                      inCurrentMonth ? `event-dot-${dayNum}` : `adjacent-event-dot-${dateKey}`
                    }
                    data-dot-tone={dotTone}
                    data-event-count={eventsOnThisDay.length}
                    className="absolute bottom-1 flex items-center gap-0.5"
                  >
                    <span className={`h-1 w-1 rounded-full ${dotColorClass}`} />
                    {eventsOnThisDay.length >= 2 && (
                      <span className={`h-1 w-1 rounded-full ${dotColorClass}`} />
                    )}
                  </span>
                )}
              </button>
            </Tooltip>
          )
        })}
      </div>

      {/* Agenda Section */}
      <div
        className={`flex flex-col gap-2 border-t border-border/60 pt-2.5 select-text ${
          validRegistrations.length > 0
            ? 'h-[188px] overflow-y-auto overscroll-contain sidebar-scrollbar'
            : ''
        }`}
      >
        {selectedDayEvents.length > 0 ? (
          <>
            <div className="flex h-5 items-center justify-between gap-1.5 shrink-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
                <span>Ngày {format(selectedDate, 'dd/MM')}</span>
                {selectedDayEvents.length > 1 && (
                  <span className="inline-flex items-center justify-center rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                    {selectedDayEvents.length}
                  </span>
                )}
              </div>
              {!isToday(selectedDate) && upcomingEvents.length > 0 && (
                <button
                  type="button"
                  onClick={handleJumpToToday}
                  className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                >
                  Sắp tới
                </button>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              {selectedDayEvents.slice(0, 3).map((event) => {
                const title = event.title || event.eventName || 'Sự kiện đã đăng ký'
                const subtext = formatEventTimeHint(event, false)
                const itemTone = getDayDotTone([event], startOfDay(selectedDate), todayStart)
                const barClass =
                  itemTone === 'upcoming'
                    ? 'bg-[#008CCC] dark:bg-sky-400'
                    : itemTone === 'completed'
                      ? 'bg-emerald-500 dark:bg-emerald-400'
                      : 'bg-slate-400 dark:bg-slate-500'

                return (
                  <Tooltip
                    content={buildAgendaTooltip(event, title)}
                    delayMs={600}
                    hideDelayMs={80}
                    key={event.id}
                  >
                    <AgendaLink
                      to={`/events/${event.eventId}`}
                      inRouter={inRouter}
                      className="group flex items-center gap-2 rounded-xl bg-muted/40 dark:bg-muted/30 hover:bg-muted/80 dark:hover:bg-muted/60 px-2 py-2 transition-colors"
                    >
                      <span className={`w-1 self-stretch rounded-full shrink-0 ${barClass}`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold leading-snug text-foreground line-clamp-2 group-hover:text-primary transition-colors">
                          {title}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                          {subtext}
                        </p>
                      </div>
                    </AgendaLink>
                  </Tooltip>
                )
              })}
              {selectedDayEvents.length > 3 && (
                <AgendaLink
                  to="/history"
                  inRouter={inRouter}
                  className="text-[11px] font-medium text-primary hover:underline px-1 pt-0.5"
                >
                  +{selectedDayEvents.length - 3} sự kiện khác
                </AgendaLink>
              )}
            </div>
          </>
        ) : upcomingEvents.length > 0 ? (
          <>
            <div className="flex h-5 items-center justify-between gap-1.5 shrink-0">
              <span className="text-[11px] font-semibold text-muted-foreground">Sắp diễn ra</span>
              <AgendaLink
                to="/history"
                inRouter={inRouter}
                className="text-[11px] font-medium text-primary hover:underline"
              >
                Lịch sử
              </AgendaLink>
            </div>
            <div className="flex flex-col gap-1.5">
              {upcomingEvents.map(({ event, eventDate }) => {
                const title = event.title || event.eventName || 'Sự kiện đã đăng ký'
                const conciseMeta =
                  formatEventTimeOnly(event) || event.location || 'Đã đăng ký'
                const countdown = getCountdownBadge(eventDate, todayStart)

                return (
                  <Tooltip
                    content={buildAgendaTooltip(event, title)}
                    delayMs={600}
                    hideDelayMs={80}
                    key={event.id}
                  >
                    <AgendaLink
                      to={`/events/${event.eventId}`}
                      inRouter={inRouter}
                      className="group flex items-center gap-2 rounded-xl bg-muted/40 dark:bg-muted/30 hover:bg-muted/80 dark:hover:bg-muted/60 px-2 py-2 transition-colors"
                    >
                      <div className="relative overflow-hidden w-9 h-10 rounded-lg border border-border/80 bg-white dark:bg-card shadow-2xs flex flex-col shrink-0">
                        <span className="w-full bg-[#EFF6FF] dark:bg-primary/20 text-[#1F5CA9] dark:text-sky-300 text-[9px] font-semibold leading-none py-1 text-center border-b border-[#DBEAFE]/80 dark:border-primary/20">
                          Th{format(eventDate, 'M')}
                        </span>
                        <span className="flex-1 flex items-center justify-center text-xs font-bold leading-none text-foreground">
                          {format(eventDate, 'dd')}
                          <span className="sr-only">/{format(eventDate, 'MM')}</span>
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold leading-snug text-foreground line-clamp-2 group-hover:text-primary transition-colors">
                          {title}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                          {countdown && (
                            <span
                              className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold shrink-0 ${countdown.className}`}
                            >
                              {countdown.label}
                            </span>
                          )}
                          <span className="text-[11px] text-muted-foreground truncate">
                            {conciseMeta}
                          </span>
                        </div>
                      </div>
                    </AgendaLink>
                  </Tooltip>
                )
              })}
            </div>
          </>
        ) : (
          <p className="text-[11px] text-muted-foreground text-center py-0.5">
            {validRegistrations.length === 0
              ? 'Chưa có sự kiện nào trong lịch'
              : `Không có sự kiện ngày ${format(selectedDate, 'dd/MM')}`}
          </p>
        )}
      </div>
    </div>
  )
}
