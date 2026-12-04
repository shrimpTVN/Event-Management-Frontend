import { apiClient } from '@/shared'

export interface EventRegistrationCounts {
  eventId: number
  capacity: number | null
  maleQuantity: number | null
  femaleQuantity: number | null
  genderConstraint: boolean
  registeredCount: number
  maleRegisteredCount: number
  femaleRegisteredCount: number
  isFull: boolean
  isMaleFull: boolean
  isFemaleFull: boolean
  registrationClosed: boolean
}

function readCounts(value: unknown): EventRegistrationCounts {
  const row = value as EventRegistrationCounts | null
  if (
    !row ||
    !Number.isSafeInteger(row.eventId) ||
    row.eventId <= 0 ||
    [row.registeredCount, row.maleRegisteredCount, row.femaleRegisteredCount].some(
      (n) => !Number.isSafeInteger(n) || n < 0
    ) ||
    ['genderConstraint', 'isFull', 'isMaleFull', 'isFemaleFull', 'registrationClosed'].some(
      (key) => typeof row[key as keyof EventRegistrationCounts] !== 'boolean'
    ) ||
    [row.capacity, row.maleQuantity, row.femaleQuantity].some(
      (n) => n !== null && (!Number.isSafeInteger(n) || n < 0)
    )
  ) {
    throw new Error('Dữ liệu số lượng đăng ký không hợp lệ.')
  }
  return row
}

export const registrationCountsService = {
  async getOne(id: number, signal?: AbortSignal): Promise<EventRegistrationCounts> {
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Mã sự kiện không hợp lệ.')
    const res: any = await apiClient.get(`/events/${id}/registration-counts`, { signal })
    const row = readCounts(res?.data ?? res)
    if (row.eventId !== id) throw new Error('Số lượng đăng ký không thuộc sự kiện yêu cầu.')
    return row
  },

  async getMany(
    eventIds: (number | string)[],
    signal?: AbortSignal
  ): Promise<EventRegistrationCounts[]> {
    const ids = [...new Set(eventIds.map(Number))]
    if (ids.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
      throw new Error('Mã sự kiện không hợp lệ.')
    }
    const results: EventRegistrationCounts[] = []
    for (let i = 0; i < ids.length; i += 100) {
      const batch = ids.slice(i, i + 100)
      const res: any = await apiClient.get('/events/registration-counts', {
        params: { ids: batch.join(',') },
        signal,
      })
      const rows = res?.data ?? res
      if (!Array.isArray(rows)) throw new Error('Dữ liệu số lượng đăng ký không hợp lệ.')
      results.push(...rows.map(readCounts).filter((row) => batch.includes(row.eventId)))
    }
    return results
  },
}

export function withRegistrationCounts<T extends { id: string; capacity?: number }>(
  event: T,
  counts?: EventRegistrationCounts
): T {
  if (!counts) return event
  return {
    ...event,
    capacity: counts.capacity ?? event.capacity,
    maleQuantity: counts.maleQuantity ?? undefined,
    femaleQuantity: counts.femaleQuantity ?? undefined,
    genderConstraint: counts.genderConstraint,
    registeredCount: counts.registeredCount,
    registeredMaleCount: counts.maleRegisteredCount,
    registeredFemaleCount: counts.femaleRegisteredCount,
    isFull: counts.isFull,
    registrationClosed: counts.registrationClosed,
  }
}
