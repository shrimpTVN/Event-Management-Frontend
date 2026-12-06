import { isUpcomingRegistration } from '@/shared/utils/registrationEligibility'
import type { HistoryStatus, RegisteredEventItem } from '../types/history.types'

export type HistorySortOrder = 'NEWEST' | 'UPCOMING_SOON' | 'OLDEST'
export type HistoryBenefitFilter = 'ALL' | 'POINTS' | 'SV5T'
export type HistoryTabBucket = Exclude<HistoryStatus, 'ALL'>

export function getHistoryTabStatus(
  event: RegisteredEventItem,
  nowMs: number = Date.now()
): HistoryTabBucket {
  const upper = String(event.status || '').trim().toUpperCase()
  if (upper === 'CANCELLED') return 'CANCELLED'
  if (upper === 'ABSENT' || upper === 'ABSENTED' || upper === 'REJECTED') return 'ABSENT'
  if (upper === 'RECORDED') return 'COMPLETED'
  if (isUpcomingRegistration(event, nowMs)) return 'UPCOMING'
  return 'PROCESSING'
}

function getEventBenefitEntries(event: RegisteredEventItem): string[] {
  const raw = event.benefits?.length
    ? event.benefits
    : [event.pointsCategory, event.criteriaSv5t]
  return raw.filter(
    (benefit): benefit is string => typeof benefit === 'string' && Boolean(benefit.trim())
  )
}

function isSv5tEntry(event: RegisteredEventItem, text: string): boolean {
  return /SV\s*5\s*T|sinh viên 5 tốt/i.test(text) || text === event.criteriaSv5t
}

export function hasPointsBenefit(event: RegisteredEventItem): boolean {
  return getEventBenefitEntries(event).some(
    (text) =>
      !isSv5tEntry(event, text) &&
      (/ĐRL|DRL|điểm rèn luyện|\+\s*\d+\s*(?:điểm|đ)/i.test(text) ||
        text === event.pointsCategory)
  )
}

export function hasSv5tBenefit(event: RegisteredEventItem): boolean {
  return getEventBenefitEntries(event).some((text) => isSv5tEntry(event, text))
}

function parseVietnameseDateString(raw?: string): number | null {
  if (!raw) return null
  const dateMatch = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (!dateMatch) return null

  const day = Number(dateMatch[1])
  const month = Number(dateMatch[2])
  const year = Number(dateMatch[3])

  let hours = 0
  let mins = 0
  const timeMatch = raw.match(/(\d{1,2})\s*[h:]\s*(\d{2})/i)
  if (timeMatch) {
    hours = Number(timeMatch[1])
    mins = Number(timeMatch[2])
  }

  const parsed = new Date(year, month - 1, day, hours, mins).getTime()
  return Number.isNaN(parsed) ? null : parsed
}

export function getEventTimestamp(event: RegisteredEventItem): number | null {
  if (event.startsAt) {
    const ts = Date.parse(event.startsAt)
    if (!Number.isNaN(ts)) return ts
  }

  const fromTime = parseVietnameseDateString(event.timeHappen)
  if (fromTime != null) return fromTime

  const fromDate = parseVietnameseDateString(event.dateHappen)
  if (fromDate != null) return fromDate

  const fallbackRaw = event.registrationDate || event.regDate || ''
  if (fallbackRaw) {
    const parsedFallback = parseVietnameseDateString(fallbackRaw) ?? Date.parse(fallbackRaw)
    if (!Number.isNaN(parsedFallback)) return parsedFallback
  }

  return null
}

function parseFlexibleTimestamp(raw?: string): number | null {
  if (!raw) return null
  const vnTs = parseVietnameseDateString(raw)
  if (vnTs != null) return vnTs
  const parsed = Date.parse(raw)
  return Number.isNaN(parsed) ? null : parsed
}

export function getRegistrationTimestamp(event: RegisteredEventItem): number | null {
  const fromReg = parseFlexibleTimestamp(event.regDate)
  if (fromReg != null) return fromReg

  const fromRegistrationDate = parseFlexibleTimestamp(event.registrationDate)
  if (fromRegistrationDate != null) return fromRegistrationDate

  return getEventTimestamp(event)
}

export function sortHistoryEvents(
  events: RegisteredEventItem[],
  sortOrder: HistorySortOrder,
  nowMs: number = Date.now()
): RegisteredEventItem[] {
  const withTs = events.map((event, index) => ({
    event,
    index,
    ts: getEventTimestamp(event),
    regTs: getRegistrationTimestamp(event),
  }))

  withTs.sort((a, b) => {
    if (sortOrder === 'NEWEST' || sortOrder === 'OLDEST') {
      if (a.regTs == null && b.regTs == null) return a.index - b.index
      if (a.regTs == null) return 1
      if (b.regTs == null) return -1

      const regDiff = sortOrder === 'NEWEST' ? b.regTs - a.regTs : a.regTs - b.regTs
      if (regDiff !== 0) return regDiff

      if (a.ts != null && b.ts != null && a.ts !== b.ts) {
        return sortOrder === 'NEWEST' ? b.ts - a.ts : a.ts - b.ts
      }
      return a.index - b.index
    }

    if (a.ts == null && b.ts == null) return a.index - b.index
    if (a.ts == null) return 1
    if (b.ts == null) return -1

    // UPCOMING_SOON: future events ascending first, then past events descending
    const aFuture = a.ts >= nowMs
    const bFuture = b.ts >= nowMs
    if (aFuture !== bFuture) {
      return aFuture ? -1 : 1
    }
    if (aFuture) {
      return a.ts - b.ts || a.index - b.index
    }
    return b.ts - a.ts || a.index - b.index
  })

  return withTs.map((item) => item.event)
}

export function formatUpcomingCountdown(
  event: RegisteredEventItem,
  nowMs: number = Date.now()
): string | null {
  const ts = getEventTimestamp(event)
  if (ts == null || ts < nowMs) return null

  const targetDate = new Date(ts)
  const nowDate = new Date(nowMs)
  const targetMidnight = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate()
  ).getTime()
  const nowMidnight = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate()
  ).getTime()

  const diffDays = Math.round((targetMidnight - nowMidnight) / 86_400_000)

  if (diffDays === 0) {
    return ts - nowMs <= 3_600_000 ? 'Sắp diễn ra' : 'Hôm nay'
  }
  if (diffDays === 1) {
    return 'Ngày mai'
  }
  if (diffDays >= 2 && diffDays <= 30) {
    return `Còn ${diffDays} ngày`
  }

  return null
}

export function formatDesktopEventDateTime(event: RegisteredEventItem): string {
  return event.timeHappen || event.dateHappen || 'Đang cập nhật'
}
