import type { EventFilterFormValues } from '../components/EventFilterModal'
import type { EventFilterOptions, FilterOption } from '../services/eventFilterOptionsService'
import { SV5T_SCOPE_LABELS } from '@/shared/utils/sv5tLabels'
import {
  isEventMatchingRegistrationStatus,
  resolveAllowedPointCategoryIds,
  ROOT_CRITERIA_CHILDREN,
} from '../services/eventService'

export const filterIds = (value?: string) =>
  (value || '')
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id && id !== 'ALL')
const clean = (value?: string) =>
  (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
const year = (value?: string) => clean(value).replace(/[–—]/g, '-').replace(/\s/g, '')
export interface FilterableEvent {
  status?: string
  dateOpen?: string
  dateClose?: string
  dateHappen?: string
  startTime?: string
  endTime?: string
  eventTypeId?: string | number
  eventTypeName?: string
  category?: string
  organizerId?: string | number
  fanpageId?: string | number
  criteriaId?: string | number
  sv5tCriteriaId?: string | number
  criteriaName?: string
  sv5tCriteriaName?: string
  semesterId?: string | number
  academicYear?: string
  semester?: { id?: string | number; academicYear?: string } | null
  eventPoints?: { pointCategoryId?: number | string }[]
  pointCategoryId?: number | string
  schoolId?: number | string | null
  schoolName?: string | null
}

export interface EventFilterMatchContext {
  userSchoolId?: number | string | null
  userSchoolName?: string | null
}

export interface EventFilterChipItem {
  id: string
  key: keyof EventFilterFormValues
  label: string
  itemValue?: string
}

const STATUS_CHIP_LABELS: Record<string, string> = {
  OPEN_REGISTRATION: 'Đang mở đăng ký',
  CLOSED_REGISTRATION: 'Đã đóng đăng ký',
  PUBLISHED: 'Sắp diễn ra',
  ONGOING: 'Đang diễn ra',
  COMPLETED: 'Đã kết thúc',
}

export function effectivePointCategoryIds(
  ids: string[],
  pointCategories?: FilterOption[]
): string[] {
  if (!ids.length) return []
  const selected = new Set(ids.map(String))
  const byId = new Map((pointCategories || []).map((item) => [String(item.id), item]))
  return ids.filter((rawId) => {
    const id = String(rawId)
    const item = byId.get(id)
    const hasSelectedChildViaParent = (pointCategories || []).some(
      (pc) =>
        String(pc.id) !== id &&
        String(pc.parentCategoryId) === id &&
        selected.has(String(pc.id))
    )
    const hasSelectedChildViaList = (item?.childIds || []).some(
      (childId) => String(childId) !== id && selected.has(String(childId))
    )
    return !hasSelectedChildViaParent && !hasSelectedChildViaList
  })
}

function localDay(value?: string) {
  if (!value) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return null
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function matchesEventFilters(
  event: FilterableEvent,
  values: EventFilterFormValues,
  options?: EventFilterOptions,
  now = new Date(),
  context?: EventFilterMatchContext
) {
  return createEventFilterMatcher(values, options, now, context)(event)
}

export function createSv5tCriteriaMatcher(value?: string, options: FilterOption[] = []) {
  const criteria = new Set(filterIds(value))
  if (!criteria.size) return () => true

  const optionsById = new Map(options.map((item) => [String(item.id), item]))
  const allowedIds = new Set(criteria)
  for (const id of criteria) {
    const descendants = optionsById.get(id)?.childIds ?? ROOT_CRITERIA_CHILDREN[Number(id)] ?? []
    descendants.forEach((child) => allowedIds.add(String(child)))
  }

  // When only a name is available, it must identify exclusively selected standards.
  const names = new Map<string, boolean>()
  for (const item of options) {
    const selected = criteria.has(String(item.id))
    for (const name of [item.label, ...(item.childNames ?? [])]) {
      const key = clean(name)
      if (key) names.set(key, (names.get(key) ?? true) && selected)
    }
  }

  return (
    event: Pick<FilterableEvent, 'criteriaId' | 'sv5tCriteriaId' | 'criteriaName' | 'sv5tCriteriaName'>
  ) => {
    const id = event.criteriaId ?? event.sv5tCriteriaId
    return id != null
      ? allowedIds.has(String(id))
      : names.get(clean(event.criteriaName || event.sv5tCriteriaName)) === true
  }
}

/** Prepare selected IDs and category descendants once for a whole result set. */
export function createEventFilterMatcher(
  values: EventFilterFormValues,
  options?: EventFilterOptions,
  now = new Date(),
  context?: EventFilterMatchContext
) {
  const statuses = filterIds(values.status)
  const types = filterIds(values.eventTypeId)
  const organizers = values.fanpageIds?.length ? values.fanpageIds : filterIds(values.fanpageId)
  const points = filterIds(values.pointCategoryId)
  const allowedPoints = points.length
    ? resolveAllowedPointCategoryIds(points, options?.pointCategories)
    : null
  const matchesSv5t = createSv5tCriteriaMatcher(values.criteriaId, options?.criterias)
  const academicYear = values.academicYear ? year(values.academicYear) : ''
  const filterSchool = Boolean(
    values.onlyMySchool && (context?.userSchoolId != null || context?.userSchoolName)
  )

  return (event: FilterableEvent) => {
    if (filterSchool) {
      const matchesSchoolId =
        event.schoolId != null &&
        context?.userSchoolId != null &&
        String(event.schoolId) === String(context.userSchoolId)
      const matchesSchoolName =
        event.schoolId == null &&
        Boolean(event.schoolName) &&
        Boolean(context?.userSchoolName) &&
        clean(event.schoolName || '') === clean(context?.userSchoolName || '')
      if (!matchesSchoolId && !matchesSchoolName) return false
    }
    if (
      statuses.length &&
      !statuses.some((status) => isEventMatchingRegistrationStatus(event, status, now))
    )
      return false
    if (types.length) {
      if (event.eventTypeId != null) {
        if (!types.includes(String(event.eventTypeId))) return false
      } else if (
        !options?.eventTypes.some(
          (type) =>
            types.includes(String(type.id)) &&
            [event.eventTypeName, event.category].some((name) => clean(name) === clean(type.label))
        )
      )
        return false
    }
    if (
      organizers.length &&
      !organizers.includes(String(event.organizerId ?? event.fanpageId ?? ''))
    )
      return false
    if (allowedPoints) {
      if (
        !(event.eventPoints || []).some((point) =>
          allowedPoints.has(Number(point.pointCategoryId))
        ) &&
        !allowedPoints.has(Number(event.pointCategoryId))
      )
        return false
    }
    if (!matchesSv5t(event)) return false
    const semesterId = event.semesterId ?? event.semester?.id
    if (
      values.semesterId &&
      values.semesterId !== 'ALL' &&
      String(semesterId ?? '') !== values.semesterId
    )
      return false
    if (values.academicYear && values.academicYear !== 'ALL') {
      const eventYear =
        event.academicYear ||
        event.semester?.academicYear ||
        options?.semesters.find((semester) => String(semester.id) === String(semesterId))
          ?.academicYear
      if (!eventYear || year(eventYear) !== academicYear) return false
    }
    if (values.dateHappenFrom || values.dateHappenTo) {
      const start = localDay(event.startTime || event.dateHappen)
      if (!start) return false
      const end = localDay(event.endTime) || start
      if (values.dateHappenFrom && end < values.dateHappenFrom) return false
      if (values.dateHappenTo && start > values.dateHappenTo) return false
    }
    return true
  }
}

export function eventFilterChipItems(
  values: EventFilterFormValues,
  options?: EventFilterOptions,
  fanpageOptions = options?.fanpages
): EventFilterChipItem[] {
  const chips: EventFilterChipItem[] = []

  if (values.onlyMySchool) {
    chips.push({ id: 'onlyMySchool', key: 'onlyMySchool', label: 'Đúng Trường của tôi' })
  }

  for (const status of filterIds(values.status)) {
    chips.push({
      id: `status:${status}`,
      key: 'status',
      label: STATUS_CHIP_LABELS[status] || status,
      itemValue: status,
    })
  }

  for (const id of filterIds(values.eventTypeId)) {
    const item = options?.eventTypes.find((option) => String(option.id) === id)
    chips.push({
      id: `eventTypeId:${id}`,
      key: 'eventTypeId',
      label: item?.label || id,
      itemValue: id,
    })
  }

  for (const id of effectivePointCategoryIds(
    filterIds(values.pointCategoryId),
    options?.pointCategories
  )) {
    const item = options?.pointCategories.find((option) => String(option.id) === id)
    chips.push({
      id: `pointCategoryId:${id}`,
      key: 'pointCategoryId',
      label: item?.label || id,
      itemValue: id,
    })
  }

  for (const id of filterIds(values.criteriaId)) {
    const item = options?.criterias.find((option) => String(option.id) === id)
    const label =
      item?.scope
        ? `${SV5T_SCOPE_LABELS[item.scope] || item.scope} · ${item.label}`
        : item?.label || id
    chips.push({
      id: `criteriaId:${id}`,
      key: 'criteriaId',
      label,
      itemValue: id,
    })
  }

  const fanpages = values.fanpageIds?.length ? values.fanpageIds : filterIds(values.fanpageId)
  for (const id of fanpages) {
    const item = fanpageOptions?.find((option) => String(option.id) === id)
    chips.push({
      id: `fanpageIds:${id}`,
      key: 'fanpageIds',
      label: item?.label || id,
      itemValue: id,
    })
  }

  if (values.academicYear && values.academicYear !== 'ALL') {
    chips.push({ id: 'academicYear', key: 'academicYear', label: values.academicYear })
  }
  if (values.semesterId && values.semesterId !== 'ALL') {
    chips.push({
      id: 'semesterId',
      key: 'semesterId',
      label:
        options?.semesters.find((item) => String(item.id) === values.semesterId)?.label ||
        `Học kỳ ${values.semesterId}`,
    })
  }
  if (values.dateHappenFrom || values.dateHappenTo) {
    chips.push({
      id: 'dateHappenFrom',
      key: 'dateHappenFrom',
      label: `${values.dateHappenFrom || '…'} → ${values.dateHappenTo || '…'}`,
    })
  }

  return chips
}

export function eventFilterChips(
  values: EventFilterFormValues,
  options?: EventFilterOptions,
  fanpageOptions = options?.fanpages
) {
  const grouped = new Map<keyof EventFilterFormValues, string[]>()
  for (const chip of eventFilterChipItems(values, options, fanpageOptions)) {
    const existing = grouped.get(chip.key)
    if (existing) {
      existing.push(chip.label)
    } else {
      grouped.set(chip.key, [chip.label])
    }
  }
  return Array.from(grouped.entries()).map(([key, labels]) => ({
    key,
    label: labels.join(', '),
  }))
}

export function removeEventFilter(
  values: EventFilterFormValues,
  key: keyof EventFilterFormValues,
  itemValue?: string,
  options?: EventFilterOptions
) {
  const next = { ...values }
  if (itemValue === undefined) {
    delete next[key]
    if (key === 'criteriaId') delete next.childCriteriaIds
    if (key === 'pointCategoryId') delete next.childCategoryIds
    if (key === 'fanpageIds') delete next.fanpageId
    if (key === 'academicYear') delete next.semesterId
    if (key === 'dateHappenFrom') delete next.dateHappenTo
    return next
  }

  if (key === 'status' || key === 'eventTypeId') {
    const remaining = filterIds(values[key]).filter((id) => id !== itemValue)
    if (remaining.length) {
      next[key] = remaining.join(',')
    } else {
      delete next[key]
    }
    return next
  }

  if (key === 'criteriaId') {
    const remaining = filterIds(values.criteriaId).filter((id) => id !== itemValue)
    if (!remaining.length) {
      delete next.criteriaId
      delete next.childCriteriaIds
      return next
    }
    next.criteriaId = remaining.join(',')
    const childCriteriaIds = new Set<string>()
    for (const cid of remaining) {
      childCriteriaIds.add(cid)
      const found = options?.criterias.find((c) => String(c.id) === cid)
      found?.childIds?.forEach((childId) => childCriteriaIds.add(String(childId)))
    }
    next.childCriteriaIds = Array.from(childCriteriaIds)
    return next
  }

  if (key === 'pointCategoryId') {
    let remaining = filterIds(values.pointCategoryId).filter((id) => id !== itemValue)
    const removedItem = options?.pointCategories.find((pc) => String(pc.id) === itemValue)
    const parentId =
      removedItem?.parentCategoryId != null ? String(removedItem.parentCategoryId) : null
    if (parentId && remaining.includes(parentId)) {
      const parentItem = options?.pointCategories.find((pc) => String(pc.id) === parentId)
      const stillHasSelectedChild = remaining.some((id) => {
        if (id === parentId) return false
        const item = options?.pointCategories.find((pc) => String(pc.id) === id)
        return (
          String(item?.parentCategoryId) === parentId ||
          Boolean(parentItem?.childIds?.some((childId) => String(childId) === id))
        )
      })
      if (!stillHasSelectedChild) {
        remaining = remaining.filter((id) => id !== parentId)
      }
    }
    if (!remaining.length) {
      delete next.pointCategoryId
      delete next.childCategoryIds
      return next
    }
    next.pointCategoryId = remaining.join(',')
    const allowedPointIds = resolveAllowedPointCategoryIds(remaining, options?.pointCategories)
    if (allowedPointIds.size) {
      next.childCategoryIds = [...allowedPointIds].map(String)
    } else {
      delete next.childCategoryIds
    }
    return next
  }

  if (key === 'fanpageIds') {
    const current = values.fanpageIds?.length ? values.fanpageIds : filterIds(values.fanpageId)
    const remaining = current.filter((id) => id !== itemValue)
    if (!remaining.length) {
      delete next.fanpageIds
      delete next.fanpageId
    } else {
      next.fanpageIds = remaining
      next.fanpageId = remaining[0]
    }
    return next
  }

  return removeEventFilter(values, key)
}
