import { resolveAllowedPointCategoryIds, type EventFilterOptions } from '@/features/events'
import { createSv5tCriteriaMatcher } from '@/features/events/utils/eventFilters'
import { matchesPageSearch } from '@/shared/components/layout/MobileSubpageHeader'
import type { AdminEvent } from '../types/fanpageAdmin.types'
import type { AdminEventTab } from './adminEventState'

export type CapacityFilter = 'AVAILABLE' | 'ALMOST_FULL' | 'FULL'
export type AttendanceFilter = 'SELF_CHECK' | 'MANUAL'
export type RestrictionFilter = 'SCHOOL_ONLY' | 'GENDER_QUOTA'

export interface FanpageEventFilterValues {
  academicYear?: string
  semesterId?: string
  dateHappenFrom?: string
  dateHappenTo?: string
  eventTypeIds?: string[]
  capacityState?: CapacityFilter
  pointCategoryIds?: string[]
  criteriaIds?: string[]
  attendanceMode?: AttendanceFilter
  restrictions?: RestrictionFilter[]
}

export interface ActiveFanpageFilterChip {
  key: string
  label: string
  remove: (values: FanpageEventFilterValues) => FanpageEventFilterValues
}

export function normalizeAcademicYear(value?: string): string {
  return (value || '')
    .trim()
    .toLowerCase()
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, '')
}

export function toLocalDay(value?: string | null): string | null {
  if (!value) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const parsed = new Date(value)
  if (!Number.isFinite(parsed.getTime())) return null
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`
}

const CAPACITY_LABELS: Record<CapacityFilter, string> = {
  AVAILABLE: 'Còn chỗ',
  ALMOST_FULL: 'Sắp đầy (≥90%)',
  FULL: 'Đã đủ chỗ',
}

const ATTENDANCE_LABELS: Record<AttendanceFilter, string> = {
  SELF_CHECK: 'Tự điểm danh',
  MANUAL: 'BTC điểm danh',
}

const RESTRICTION_LABELS: Record<RestrictionFilter, string> = {
  SCHOOL_ONLY: 'Giới hạn theo Trường',
  GENDER_QUOTA: 'Giới hạn Nam / Nữ',
}

function formatDayDisplay(isoDay: string): string {
  const m = isoDay.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : isoDay
}

function findPointCategoryLabel(id: string, options?: EventFilterOptions): string {
  const found = options?.pointCategories?.find((pc) => String(pc.id) === String(id))
  return found?.label || `Mục #${id}`
}

function findCriteriaLabel(id: string, options?: EventFilterOptions): string {
  const found = options?.criterias?.find((c) => String(c.id) === String(id))
  if (found) return found.label
  for (const c of options?.criterias ?? []) {
    const idx = (c.childIds ?? []).findIndex((cid) => String(cid) === String(id))
    if (idx !== -1 && c.childNames?.[idx]) {
      return c.childNames[idx]
    }
  }
  return `Tiêu chí #${id}`
}

export function buildActiveFanpageFilterChips(
  values: FanpageEventFilterValues,
  options?: EventFilterOptions
): ActiveFanpageFilterChip[] {
  const chips: ActiveFanpageFilterChip[] = []

  if (values.academicYear && values.academicYear !== 'ALL') {
    const matchedAy = options?.academicYears?.find(
      (ay) =>
        normalizeAcademicYear(ay.label) === normalizeAcademicYear(values.academicYear) ||
        normalizeAcademicYear(ay.note) === normalizeAcademicYear(values.academicYear)
    )
    chips.push({
      key: `year:${values.academicYear}`,
      label: `Năm học: ${matchedAy?.label || values.academicYear}`,
      remove: (prev) => ({ ...prev, academicYear: undefined }),
    })
  }

  if (values.semesterId && values.semesterId !== 'ALL') {
    const sem = options?.semesters?.find((s) => String(s.id) === String(values.semesterId))
    chips.push({
      key: `semester:${values.semesterId}`,
      label: `Học kỳ: ${sem?.shortLabel || sem?.label || `#${values.semesterId}`}`,
      remove: (prev) => ({ ...prev, semesterId: undefined }),
    })
  }

  if (values.dateHappenFrom || values.dateHappenTo) {
    const dateLabel =
      values.dateHappenFrom && values.dateHappenTo
        ? values.dateHappenFrom === values.dateHappenTo
          ? `Ngày: ${formatDayDisplay(values.dateHappenFrom)}`
          : `Ngày: ${formatDayDisplay(values.dateHappenFrom)} – ${formatDayDisplay(values.dateHappenTo)}`
        : values.dateHappenFrom
          ? `Từ ngày: ${formatDayDisplay(values.dateHappenFrom)}`
          : `Đến ngày: ${formatDayDisplay(values.dateHappenTo!)}`

    chips.push({
      key: 'dateRange',
      label: dateLabel,
      remove: (prev) => ({ ...prev, dateHappenFrom: undefined, dateHappenTo: undefined }),
    })
  }

  for (const typeId of values.eventTypeIds ?? []) {
    const found = options?.eventTypes?.find((et) => String(et.id) === String(typeId))
    chips.push({
      key: `type:${typeId}`,
      label: found?.label || `Loại #${typeId}`,
      remove: (prev) => {
        const next = (prev.eventTypeIds ?? []).filter((id) => id !== typeId)
        return { ...prev, eventTypeIds: next.length ? next : undefined }
      },
    })
  }

  if (values.capacityState) {
    chips.push({
      key: `capacity:${values.capacityState}`,
      label: CAPACITY_LABELS[values.capacityState],
      remove: (prev) => ({ ...prev, capacityState: undefined }),
    })
  }

  if (values.attendanceMode) {
    chips.push({
      key: `attendance:${values.attendanceMode}`,
      label: ATTENDANCE_LABELS[values.attendanceMode],
      remove: (prev) => ({ ...prev, attendanceMode: undefined }),
    })
  }

  for (const restriction of values.restrictions ?? []) {
    chips.push({
      key: `restriction:${restriction}`,
      label: RESTRICTION_LABELS[restriction],
      remove: (prev) => {
        const next = (prev.restrictions ?? []).filter((r) => r !== restriction)
        return { ...prev, restrictions: next.length ? next : undefined }
      },
    })
  }

  const selectedPointIds = values.pointCategoryIds ?? []
  const pointCategories = options?.pointCategories ?? []
  const rootsWithSelectedChild = new Set<string>()
  for (const catId of selectedPointIds) {
    const found = pointCategories.find((pc) => String(pc.id) === String(catId))
    if (found?.parentCategoryId != null) {
      rootsWithSelectedChild.add(String(found.parentCategoryId))
    }
  }

  for (const catId of selectedPointIds) {
    if (rootsWithSelectedChild.has(String(catId))) continue
    chips.push({
      key: `point:${catId}`,
      label: `ĐRL: ${findPointCategoryLabel(catId, options)}`,
      remove: (prev) => {
        const remaining = (prev.pointCategoryIds ?? []).filter((id) => id !== catId)
        const removedItem = pointCategories.find((pc) => String(pc.id) === String(catId))
        const parentId = removedItem?.parentCategoryId ? String(removedItem.parentCategoryId) : null
        const next =
          parentId &&
          !remaining.some((id) => {
            const sibling = pointCategories.find((pc) => String(pc.id) === String(id))
            return sibling?.parentCategoryId != null && String(sibling.parentCategoryId) === parentId
          })
            ? remaining.filter((id) => id !== parentId)
            : remaining
        return { ...prev, pointCategoryIds: next.length ? next : undefined }
      },
    })
  }

  for (const critId of values.criteriaIds ?? []) {
    chips.push({
      key: `criteria:${critId}`,
      label: `SV5T: ${findCriteriaLabel(critId, options)}`,
      remove: (prev) => {
        const next = (prev.criteriaIds ?? []).filter((id) => id !== critId)
        return { ...prev, criteriaIds: next.length ? next : undefined }
      },
    })
  }

  return chips
}

export function countActiveFanpageFilters(
  values: FanpageEventFilterValues,
  options?: EventFilterOptions
): number {
  return buildActiveFanpageFilterChips(values, options).length
}

export interface FilterAdminEventsParams {
  searchTerm?: string
  activeStatusTab?: string
  filters: FanpageEventFilterValues
  options?: EventFilterOptions
  eventStates: Map<string, { tab: AdminEventTab | null }>
  registeredCountMap?: Record<string, number>
}

export function filterAdminEvents(
  events: AdminEvent[],
  {
    searchTerm = '',
    activeStatusTab = 'ALL',
    filters,
    options,
    eventStates,
    registeredCountMap,
  }: FilterAdminEventsParams
): AdminEvent[] {
  const selectedTypeIds = new Set((filters.eventTypeIds ?? []).map(String).filter(Boolean))
  const selectedTypeNames = new Set(
    [...selectedTypeIds]
      .map((tid) => {
        const found = options?.eventTypes?.find((et) => String(et.id) === tid)
        return found?.label?.trim().toLowerCase()
      })
      .filter((label): label is string => Boolean(label))
  )

  const rawPointCatIds = (filters.pointCategoryIds ?? []).map(String).filter(Boolean)
  const allowedPointCatIds = resolveAllowedPointCategoryIds(
    rawPointCatIds,
    options?.pointCategories
  )

  const criteriaIdsJoined = (filters.criteriaIds ?? []).map(String).filter(Boolean).join(',')
  const matchesSv5t = createSv5tCriteriaMatcher(criteriaIdsJoined, options?.criterias)

  const targetAcademicYear =
    filters.academicYear && filters.academicYear !== 'ALL'
      ? normalizeAcademicYear(filters.academicYear)
      : ''

  const matchingYearSemesterIds = new Set<string>()
  if (targetAcademicYear && options?.semesters) {
    for (const sem of options.semesters) {
      if (normalizeAcademicYear(sem.academicYear) === targetAcademicYear) {
        matchingYearSemesterIds.add(String(sem.id))
      }
    }
  }

  return events.filter((evt) => {
    // 1. Diacritic-insensitive search across name, code, location
    if (searchTerm.trim() && !matchesPageSearch(searchTerm, evt.name, evt.code, evt.location)) {
      return false
    }

    // 2. Status tab
    const state = eventStates.get(evt.id)
    if (activeStatusTab !== 'ALL' && state?.tab !== activeStatusTab) {
      return false
    }

    // 3. Academic Year (strict match — never silently pass non-matching or missing metadata)
    if (targetAcademicYear) {
      const evtYearNorm = normalizeAcademicYear(evt.academicYear)
      const matchesDirectYear = Boolean(evtYearNorm && evtYearNorm === targetAcademicYear)
      const matchesSemesterYear =
        evt.semesterId != null && matchingYearSemesterIds.has(String(evt.semesterId))
      if (!matchesDirectYear && !matchesSemesterYear) {
        return false
      }
    }

    // 4. Semester
    if (filters.semesterId && filters.semesterId !== 'ALL') {
      if (evt.semesterId == null || String(evt.semesterId) !== String(filters.semesterId)) {
        return false
      }
    }

    // 5. Event date range (local YYYY-MM-DD of event start)
    if (filters.dateHappenFrom || filters.dateHappenTo) {
      const eventDay =
        toLocalDay(evt.startsAt) || toLocalDay(evt.dateHappen) || toLocalDay(evt.dateStart)
      if (!eventDay) return false
      if (filters.dateHappenFrom && eventDay < filters.dateHappenFrom) return false
      if (filters.dateHappenTo && eventDay > filters.dateHappenTo) return false
    }

    // 6. Event Types (strict by ID, exact type name fallback only when ID is missing)
    if (selectedTypeIds.size > 0) {
      if (evt.eventTypeId != null) {
        if (!selectedTypeIds.has(String(evt.eventTypeId))) return false
      } else {
        const evtTypeName = (evt.eventTypeName || '').trim().toLowerCase()
        if (!evtTypeName || !selectedTypeNames.has(evtTypeName)) return false
      }
    }

    // 7. Capacity state
    if (filters.capacityState) {
      const count = registeredCountMap?.[evt.id] ?? evt.registeredCount ?? 0
      const cap = evt.capacity ?? 0
      if (filters.capacityState === 'FULL' && !(cap > 0 && count >= cap)) {
        return false
      }
      if (filters.capacityState === 'ALMOST_FULL' && !(cap > 0 && count < cap && count / cap >= 0.9)) {
        return false
      }
      if (filters.capacityState === 'AVAILABLE' && cap > 0 && count >= cap) {
        return false
      }
    }

    // 8. ĐRL Point Categories (reads real AdminEvent fields: trainingPointCategoryId & eventPoints)
    if (rawPointCatIds.length > 0) {
      const evtCatIds = new Set<number>()
      if (evt.trainingPointCategoryId != null && Number.isFinite(Number(evt.trainingPointCategoryId))) {
        evtCatIds.add(Number(evt.trainingPointCategoryId))
      }
      for (const ep of evt.eventPoints ?? []) {
        if (ep.pointCategoryId != null && Number.isFinite(Number(ep.pointCategoryId))) {
          evtCatIds.add(Number(ep.pointCategoryId))
        }
      }

      const rawIdNums = rawPointCatIds.map(Number).filter(Number.isFinite)
      const targetIds = allowedPointCatIds.size > 0 ? allowedPointCatIds : new Set(rawIdNums)
      const hasMatch = [...evtCatIds].some((id) => targetIds.has(id))
      if (!hasMatch) return false
    }

    // 9. SV5T Criteria (supports single sv5tCriteriaId/sv5tCriteriaName and sv5tCriteriaIds array)
    if (criteriaIdsJoined) {
      const candidates =
        evt.sv5tCriteriaIds && evt.sv5tCriteriaIds.length > 0
          ? evt.sv5tCriteriaIds.map((id) => ({
              sv5tCriteriaId: id,
              sv5tCriteriaName: evt.sv5tCriteriaName ?? undefined,
            }))
          : [
              {
                sv5tCriteriaId: evt.sv5tCriteriaId,
                sv5tCriteriaName: evt.sv5tCriteriaName ?? undefined,
              },
            ]
      if (!candidates.some((candidate) => matchesSv5t(candidate))) {
        return false
      }
    }

    // 10. Attendance Mode
    if (filters.attendanceMode) {
      const isSelfCheck = Boolean(evt.allowSelfCheck || evt.attendanceMethod === 'STUDENT_PROOF')
      if (filters.attendanceMode === 'SELF_CHECK' && !isSelfCheck) return false
      if (filters.attendanceMode === 'MANUAL' && isSelfCheck) return false
    }

    // 11. Restrictions (AND when multiple checked)
    if (filters.restrictions && filters.restrictions.length > 0) {
      if (
        filters.restrictions.includes('SCHOOL_ONLY') &&
        !(evt.schoolId != null && Number(evt.schoolId) > 0)
      ) {
        return false
      }
      if (filters.restrictions.includes('GENDER_QUOTA') && !evt.genderConstraint) {
        return false
      }
    }

    return true
  })
}
