import {
  eventFilterOptionsService,
  type EventFilterOptions,
  type FilterOption,
} from '@/features/events/services/eventFilterOptionsService'
import { resolveAllowedPointCategoryIds } from '@/features/events/services/eventService'
import {
  createSv5tCriteriaMatcher,
  effectivePointCategoryIds,
} from '@/features/events/utils/eventFilters'
import { SV5T_SCOPE_LABELS } from '@/shared/utils/sv5tLabels'
import type { RegisteredEventItem } from '../types/history.types'
import { getEventTerm } from './historyStatsUtils'
import { getEventTimestamp } from './historyViewUtils'

export type HistoryAttendanceStateFilter = 'UNCHECKED' | 'CHECKED_IN_OR_PROOF'
export type HistoryAttendanceModeFilter = 'SELF_PROOF' | 'MANUAL'

export interface HistoryOrganizerOption {
  id: string
  label: string
}

export interface HistoryFilterValues {
  dateHappenFrom?: string
  dateHappenTo?: string
  attendanceStates?: HistoryAttendanceStateFilter[]
  attendanceModes?: HistoryAttendanceModeFilter[]
  eventTypeIds?: string[]
  pointCategoryIds?: string[]
  criteriaIds?: string[]
  academicYear?: string
  semesterId?: string
  fanpageIds?: string[]
}

export interface HistoryFilterChipItem {
  id: string
  key: keyof HistoryFilterValues
  label: string
  itemValue?: string
}

export const EMPTY_HISTORY_FILTERS: HistoryFilterValues = {}

const ATTENDANCE_STATE_LABELS: Record<HistoryAttendanceStateFilter, string> = {
  UNCHECKED: 'Chưa điểm danh',
  CHECKED_IN_OR_PROOF: 'Đã check-in / có minh chứng',
}

const ATTENDANCE_MODE_LABELS: Record<HistoryAttendanceModeFilter, string> = {
  SELF_PROOF: 'Tự điểm danh (minh chứng)',
  MANUAL: 'BTC điểm danh',
}

function cleanText(value?: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

const normalizeYear = (value?: string) =>
  cleanText(value).replace(/[–—]/g, '-').replace(/\s/g, '')

function getLocalDay(event: RegisteredEventItem): string | null {
  const ts = getEventTimestamp(event)
  if (ts != null) {
    const d = new Date(ts)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  const match = (event.dateHappen || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (match) {
    return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`
  }
  return null
}

function hasCheckedInOrProof(event: RegisteredEventItem): boolean {
  const upperStatus = String(event.status || '').trim().toUpperCase()
  return Boolean(
    event.checkInAt ||
      event.checkOutAt ||
      event.hasProof ||
      event.evidenceUrl ||
      event.checkInEvidenceUrl ||
      event.checkOutEvidenceUrl ||
      ['CHECKED_IN', 'COMPLETED', 'CONFIRMED', 'RECORDED'].includes(upperStatus)
  )
}

export function getHistoryOrganizerKey(event: RegisteredEventItem): string {
  if (event.fanpageId != null && String(event.fanpageId).trim()) {
    return String(event.fanpageId)
  }
  const orgName = (event.organizer?.name || '').trim()
  return orgName ? `name:${orgName.toLowerCase()}` : ''
}

export function extractHistoryOrganizers(
  events: RegisteredEventItem[]
): HistoryOrganizerOption[] {
  const map = new Map<string, string>()
  for (const event of events) {
    const key = getHistoryOrganizerKey(event)
    if (!key) continue
    const label = (event.organizer?.name || '').trim() || `Fanpage #${key}`
    if (!map.has(key)) {
      map.set(key, label)
    }
  }
  return Array.from(map.entries()).map(([id, label]) => ({ id, label }))
}

export function extractHistoryEventTypes(
  events: RegisteredEventItem[],
  options?: EventFilterOptions
): FilterOption[] {
  const map = new Map<string, FilterOption>()
  for (const item of options?.eventTypes || []) {
    map.set(String(item.id), item)
  }
  for (const event of events) {
    if (event.eventTypeId != null) {
      const id = String(event.eventTypeId)
      if (!map.has(id)) {
        map.set(id, {
          id: event.eventTypeId,
          label: event.eventTypeName || `Loại hình #${id}`,
        })
      }
    }
  }
  return Array.from(map.values())
}

export function hasActiveHistoryFilters(filters: HistoryFilterValues): boolean {
  return Boolean(
    filters.dateHappenFrom ||
      filters.dateHappenTo ||
      filters.attendanceStates?.length ||
      filters.attendanceModes?.length ||
      filters.eventTypeIds?.length ||
      filters.pointCategoryIds?.length ||
      filters.criteriaIds?.length ||
      (filters.academicYear && filters.academicYear !== 'ALL') ||
      (filters.semesterId && filters.semesterId !== 'ALL') ||
      filters.fanpageIds?.length
  )
}

export function matchesHistoryFilters(
  event: RegisteredEventItem,
  filters: HistoryFilterValues,
  options?: EventFilterOptions,
  fanpageOptions: Pick<FilterOption, 'id' | 'label'>[] = options?.fanpages ?? []
): boolean {
  if (filters.dateHappenFrom || filters.dateHappenTo) {
    const day = getLocalDay(event)
    if (!day) return false
    if (filters.dateHappenFrom && day < filters.dateHappenFrom) return false
    if (filters.dateHappenTo && day > filters.dateHappenTo) return false
  }

  if (filters.attendanceStates?.length) {
    const checked = hasCheckedInOrProof(event)
    const matched = filters.attendanceStates.some((state) =>
      state === 'CHECKED_IN_OR_PROOF' ? checked : !checked
    )
    if (!matched) return false
  }

  if (filters.attendanceModes?.length) {
    const isSelfProof =
      event.attendanceMethod === 'STUDENT_PROOF' || Boolean(event.allowSelfCheck)
    const isManual =
      event.attendanceMethod === 'MANUAL' ||
      (!event.attendanceMethod && event.allowSelfCheck === false)
    const matched = filters.attendanceModes.some((mode) =>
      mode === 'SELF_PROOF' ? isSelfProof : isManual
    )
    if (!matched) return false
  }

  if (filters.eventTypeIds?.length) {
    const typeIds = filters.eventTypeIds.map(String)
    if (event.eventTypeId != null) {
      if (!typeIds.includes(String(event.eventTypeId))) return false
    } else if (event.eventTypeName) {
      const eventTypeClean = cleanText(event.eventTypeName)
      const matched = (options?.eventTypes || []).some(
        (item) => typeIds.includes(String(item.id)) && cleanText(item.label) === eventTypeClean
      )
      if (!matched) return false
    } else {
      return false
    }
  }

  if (filters.pointCategoryIds?.length) {
    const allowedPoints = resolveAllowedPointCategoryIds(
      filters.pointCategoryIds,
      options?.pointCategories
    )
    if (event.eventPoints?.length) {
      const hasMatch = event.eventPoints.some((ep) =>
        allowedPoints.has(Number(ep.pointCategoryId))
      )
      if (!hasMatch) return false
    } else {
      const fallbackTexts = [
        event.pointsCategory,
        ...(event.benefits || []),
        ...(event.benefitDetails || []),
      ]
        .filter((t): t is string => Boolean(t))
        .map(cleanText)
      const selectedOptions = (options?.pointCategories || []).filter((pc) =>
        allowedPoints.has(Number(pc.id))
      )
      const matchedText = selectedOptions.some((pc) => {
        const label = cleanText(pc.label)
        if (!label) return false
        const codePart = label.split('·')[0].trim()
        return fallbackTexts.some(
          (text) => text.includes(label) || (codePart.length >= 4 && text.includes(codePart))
        )
      })
      if (!matchedText) return false
    }
  }

  if (filters.criteriaIds?.length) {
    const matchesSv5t = createSv5tCriteriaMatcher(
      filters.criteriaIds.join(','),
      options?.criterias
    )
    const matched = matchesSv5t({
      criteriaId: event.criteriaId,
      criteriaName: event.criteriaSv5t,
    })
    if (!matched) return false
  }

  if (filters.semesterId && filters.semesterId !== 'ALL') {
    const eventSemesterId = event.semesterId ?? event.semester?.id
    if (eventSemesterId != null) {
      if (String(eventSemesterId) !== String(filters.semesterId)) return false
    } else {
      const selectedSemester = options?.semesters.find(
        (item) => String(item.id) === String(filters.semesterId)
      )
      const term = getEventTerm(event)
      if (
        !term ||
        !selectedSemester?.number ||
        String(term.semester) !== String(selectedSemester.number)
      ) {
        return false
      }
    }
  }

  if (filters.academicYear && filters.academicYear !== 'ALL') {
    const eventSemesterId = event.semesterId ?? event.semester?.id
    const eventYear =
      event.academicYear ||
      event.semester?.academicYear ||
      options?.semesters.find((semester) => String(semester.id) === String(eventSemesterId))
        ?.academicYear ||
      getEventTerm(event)?.year
    if (!eventYear || normalizeYear(eventYear) !== normalizeYear(filters.academicYear)) {
      return false
    }
  }

  if (filters.fanpageIds?.length) {
    const selectedIds = filters.fanpageIds.map(String)
    const orgKey = getHistoryOrganizerKey(event)
    const directMatch =
      (event.fanpageId != null && selectedIds.includes(String(event.fanpageId))) ||
      (Boolean(orgKey) && selectedIds.includes(orgKey))
    if (!directMatch) {
      const orgNameClean = cleanText(event.organizer?.name)
      const allKnownFanpages = [...fanpageOptions, ...(options?.fanpages ?? [])]
      const labelMatch =
        Boolean(orgNameClean) &&
        allKnownFanpages.some(
          (item) => selectedIds.includes(String(item.id)) && cleanText(item.label) === orgNameClean
        )
      if (!labelMatch) return false
    }
  }

  return true
}

export function historyFilterChipItems(
  filters: HistoryFilterValues,
  options?: EventFilterOptions,
  fanpageOptions: (HistoryOrganizerOption | FilterOption)[] = options?.fanpages ?? [],
  events: RegisteredEventItem[] = []
): HistoryFilterChipItem[] {
  const chips: HistoryFilterChipItem[] = []

  if (filters.dateHappenFrom || filters.dateHappenTo) {
    chips.push({
      id: 'dateHappenFrom',
      key: 'dateHappenFrom',
      label: `${filters.dateHappenFrom || '…'} → ${filters.dateHappenTo || '…'}`,
    })
  }

  for (const state of filters.attendanceStates || []) {
    chips.push({
      id: `attendanceStates:${state}`,
      key: 'attendanceStates',
      label: ATTENDANCE_STATE_LABELS[state] || state,
      itemValue: state,
    })
  }

  for (const mode of filters.attendanceModes || []) {
    chips.push({
      id: `attendanceModes:${mode}`,
      key: 'attendanceModes',
      label: ATTENDANCE_MODE_LABELS[mode] || mode,
      itemValue: mode,
    })
  }

  const knownEventTypes = extractHistoryEventTypes(events, options)
  for (const id of filters.eventTypeIds || []) {
    const found = knownEventTypes.find((item) => String(item.id) === String(id))
    chips.push({
      id: `eventTypeIds:${id}`,
      key: 'eventTypeIds',
      label: found?.label || `Loại hình #${id}`,
      itemValue: String(id),
    })
  }

  const effectivePointIds = effectivePointCategoryIds(
    (filters.pointCategoryIds || []).map(String),
    options?.pointCategories
  )
  for (const id of effectivePointIds) {
    const found = options?.pointCategories.find((item) => String(item.id) === id)
    chips.push({
      id: `pointCategoryIds:${id}`,
      key: 'pointCategoryIds',
      label: found?.label || id,
      itemValue: id,
    })
  }

  for (const id of filters.criteriaIds || []) {
    const found = options?.criterias.find((item) => String(item.id) === String(id))
    const label = found?.scope
      ? `${SV5T_SCOPE_LABELS[found.scope] || found.scope} · ${found.label}`
      : found?.label || id
    chips.push({
      id: `criteriaIds:${id}`,
      key: 'criteriaIds',
      label,
      itemValue: String(id),
    })
  }

  const fallbackOrganizers = extractHistoryOrganizers(events)
  for (const id of filters.fanpageIds || []) {
    const found =
      fanpageOptions.find((item) => String(item.id) === String(id)) ||
      options?.fanpages.find((item) => String(item.id) === String(id)) ||
      fallbackOrganizers.find((item) => String(item.id) === String(id))
    chips.push({
      id: `fanpageIds:${id}`,
      key: 'fanpageIds',
      label: found?.label || id,
      itemValue: String(id),
    })
  }

  if (filters.academicYear && filters.academicYear !== 'ALL') {
    chips.push({ id: 'academicYear', key: 'academicYear', label: filters.academicYear })
  }

  if (filters.semesterId && filters.semesterId !== 'ALL') {
    chips.push({
      id: 'semesterId',
      key: 'semesterId',
      label:
        options?.semesters.find((item) => String(item.id) === String(filters.semesterId))?.label ||
        `Học kỳ ${filters.semesterId}`,
    })
  }

  return chips
}

export function removeHistoryFilter(
  filters: HistoryFilterValues,
  key: keyof HistoryFilterValues,
  itemValue?: string,
  options?: EventFilterOptions
): HistoryFilterValues {
  const next: HistoryFilterValues = { ...filters }

  if (key === 'dateHappenFrom' || key === 'dateHappenTo') {
    delete next.dateHappenFrom
    delete next.dateHappenTo
    return next
  }

  if (itemValue === undefined) {
    delete next[key]
    if (key === 'academicYear') delete next.semesterId
    return next
  }

  if (key === 'pointCategoryIds') {
    let remaining = (filters.pointCategoryIds || []).map(String).filter((id) => id !== itemValue)
    const removedItem = options?.pointCategories.find((pc) => String(pc.id) === itemValue)
    const parentId =
      removedItem?.parentCategoryId != null ? String(removedItem.parentCategoryId) : null
    if (parentId && remaining.includes(parentId)) {
      const parentItem = options?.pointCategories.find((pc) => String(pc.id) === parentId)
      const stillHasChild = remaining.some((id) => {
        if (id === parentId) return false
        const item = options?.pointCategories.find((pc) => String(pc.id) === id)
        return (
          String(item?.parentCategoryId) === parentId ||
          Boolean(parentItem?.childIds?.some((childId) => String(childId) === id))
        )
      })
      if (!stillHasChild) {
        remaining = remaining.filter((id) => id !== parentId)
      }
    }
    if (remaining.length) {
      next.pointCategoryIds = remaining
    } else {
      delete next.pointCategoryIds
    }
    return next
  }

  const currentList = (filters[key] as string[] | undefined) || []
  const remaining = currentList.filter((item) => String(item) !== String(itemValue))
  if (remaining.length) {
    ;(next as Record<string, unknown>)[key] = remaining
  } else {
    delete next[key]
  }
  return next
}

export function countActiveHistoryFilters(
  filters: HistoryFilterValues,
  options?: EventFilterOptions,
  organizerOptions: (HistoryOrganizerOption | FilterOption)[] = options?.fanpages ?? [],
  events: RegisteredEventItem[] = []
): number {
  return historyFilterChipItems(filters, options, organizerOptions, events).length
}

export const historyFilterOptionsQueryOptions = {
  queryKey: ['event-filter-options'] as const,
  queryFn: () => eventFilterOptionsService.getFilterOptions(),
  staleTime: 5 * 60_000,
}
