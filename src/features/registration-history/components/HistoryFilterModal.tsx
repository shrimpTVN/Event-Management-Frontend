import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { format, endOfMonth, endOfWeek, startOfMonth, startOfWeek } from 'date-fns'
import { Check, ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip } from '@/components/ui/tooltip'
import {
  EventFanpageFilter,
} from '@/features/events/components/EventFanpageFilter'
import type {
  EventFilterOptions,
  FilterOption,
} from '@/features/events/services/eventFilterOptionsService'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { cn } from '@/shared/utils/cn'
import { SV5T_SCOPE_LABELS } from '@/shared/utils/sv5tLabels'
import type { RegisteredEventItem } from '../types/history.types'
import {
  EMPTY_HISTORY_FILTERS,
  countActiveHistoryFilters,
  extractHistoryEventTypes,
  extractHistoryOrganizers,
  hasActiveHistoryFilters,
  historyFilterOptionsQueryOptions,
  type HistoryAttendanceModeFilter,
  type HistoryAttendanceStateFilter,
  type HistoryFilterValues,
  type HistoryOrganizerOption,
} from '../utils/historyFilters'

export interface HistoryFilterModalProps {
  isOpen: boolean
  onClose: () => void
  initialValues?: HistoryFilterValues
  onApply: (values: HistoryFilterValues) => void
  events?: RegisteredEventItem[]
  organizerOptions?: HistoryOrganizerOption[]
  options?: EventFilterOptions
}

const UNSCOPED = 'UNSCOPED'
const QUICK_EVENT_TYPE_COUNT = 6
const SEARCHABLE_SCOPE_COUNT = 8

const ATTENDANCE_STATE_OPTIONS: { key: HistoryAttendanceStateFilter; label: string }[] = [
  { key: 'UNCHECKED', label: 'Chưa điểm danh' },
  { key: 'CHECKED_IN_OR_PROOF', label: 'Đã check-in / có minh chứng' },
]

const ATTENDANCE_MODE_OPTIONS: { key: HistoryAttendanceModeFilter; label: string }[] = [
  { key: 'SELF_PROOF', label: 'Tự điểm danh (minh chứng)' },
  { key: 'MANUAL', label: 'BTC điểm danh' },
]

const normalizeSearch = (value: string) =>
  value
    .trim()
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')

const criteriaScopeLabel = (scope: string) =>
  scope === UNSCOPED ? 'Chưa phân cấp' : SV5T_SCOPE_LABELS[scope] || scope

function toggleArrayItem<T extends string>(list: T[] | undefined, value: T): T[] | undefined {
  const current = list || []
  const next = current.includes(value)
    ? current.filter((item) => item !== value)
    : [...current, value]
  return next.length > 0 ? next : undefined
}

export const HistoryFilterModal: React.FC<HistoryFilterModalProps> = (props) =>
  props.isOpen ? <HistoryFilterPanel {...props} /> : null

const HistoryFilterPanel: React.FC<HistoryFilterModalProps> = ({
  isOpen,
  onClose,
  initialValues: incomingValues = EMPTY_HISTORY_FILTERS,
  onApply,
  events = [],
  organizerOptions: suppliedOrganizers,
  options: suppliedOptions,
}) => {
  const initialValues = useRef(incomingValues).current
  const isMobile = useMediaQuery('(max-width: 767px)')
  const [formValues, setFormValues] = useState<HistoryFilterValues>(initialValues)
  const [timePreset, setTimePreset] = useState<
    'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'CUSTOM' | null
  >(null)
  const [showAllEventTypes, setShowAllEventTypes] = useState(false)
  const [eventTypeSearch, setEventTypeSearch] = useState('')
  const [criteriaScope, setCriteriaScope] = useState('')
  const [scopeSearch, setScopeSearch] = useState('')
  const [selectedAcademicYear, setSelectedAcademicYear] = useState<string>(
    initialValues.academicYear || 'ALL'
  )
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(
    Boolean(
      (initialValues.academicYear && initialValues.academicYear !== 'ALL') ||
        (initialValues.semesterId && initialValues.semesterId !== 'ALL') ||
        initialValues.fanpageIds?.length
    )
  )
  const [fanpagePickerOpen, setFanpagePickerOpen] = useState(false)

  const dateRangeId = useId()
  const dateRangeErrorId = useId()
  const eventTypeListId = useId()
  const scopeId = useId()
  const advancedId = useId()
  const advancedRef = useRef<HTMLDivElement>(null)

  const { data: queriedOptions, isLoading: isQueryLoading } = useQuery<EventFilterOptions>({
    ...historyFilterOptionsQueryOptions,
    enabled: isOpen && !suppliedOptions,
  })
  const options = suppliedOptions ?? queriedOptions
  const isLoadingOptions = !suppliedOptions && !options && isQueryLoading

  const organizerOptions = useMemo(
    () => suppliedOrganizers ?? extractHistoryOrganizers(events),
    [suppliedOrganizers, events]
  )

  useEffect(() => {
    if (!isOpen) return
    setFormValues(initialValues)
    setEventTypeSearch('')
    setFanpagePickerOpen(false)

    if (initialValues.academicYear) {
      setSelectedAcademicYear(initialValues.academicYear)
    } else if (initialValues.semesterId && options?.semesters) {
      const matchingSem = options.semesters.find(
        (s) => String(s.id) === String(initialValues.semesterId)
      )
      setSelectedAcademicYear(matchingSem?.academicYear || 'ALL')
    } else {
      setSelectedAcademicYear('ALL')
    }

    if (
      (initialValues.academicYear && initialValues.academicYear !== 'ALL') ||
      (initialValues.semesterId && initialValues.semesterId !== 'ALL') ||
      initialValues.fanpageIds?.length
    ) {
      setIsAdvancedOpen(true)
    }

    if (!initialValues.dateHappenFrom && !initialValues.dateHappenTo) {
      setTimePreset(null)
    } else {
      const today = new Date()
      const todayStr = format(today, 'yyyy-MM-dd')
      const weekStartStr = format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd')
      const weekEndStr = format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd')
      const monthStartStr = format(startOfMonth(today), 'yyyy-MM-dd')
      const monthEndStr = format(endOfMonth(today), 'yyyy-MM-dd')

      if (initialValues.dateHappenFrom === todayStr && initialValues.dateHappenTo === todayStr) {
        setTimePreset('TODAY')
      } else if (
        initialValues.dateHappenFrom === weekStartStr &&
        initialValues.dateHappenTo === weekEndStr
      ) {
        setTimePreset('THIS_WEEK')
      } else if (
        initialValues.dateHappenFrom === monthStartStr &&
        initialValues.dateHappenTo === monthEndStr
      ) {
        setTimePreset('THIS_MONTH')
      } else {
        setTimePreset('CUSTOM')
      }
    }
  }, [isOpen, initialValues])

  useEffect(() => {
    if (
      isOpen &&
      !initialValues.academicYear &&
      initialValues.semesterId &&
      selectedAcademicYear === 'ALL'
    ) {
      const semester = options?.semesters.find(
        (item) => String(item.id) === String(initialValues.semesterId)
      )
      if (semester?.academicYear) setSelectedAcademicYear(semester.academicYear)
    }
  }, [isOpen, initialValues, options?.semesters, selectedAcademicYear])

  const availableSemesters = useMemo(() => {
    if (!options?.semesters) return []
    if (!selectedAcademicYear || selectedAcademicYear === 'ALL') {
      return options.semesters
    }
    return options.semesters.filter(
      (s) => !s.academicYear || s.academicYear === selectedAcademicYear
    )
  }, [options?.semesters, selectedAcademicYear])

  const handleSelectTimePreset = (preset: 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'CUSTOM') => {
    if (timePreset === preset) {
      setTimePreset(null)
      setFormValues((prev) => ({ ...prev, dateHappenFrom: undefined, dateHappenTo: undefined }))
      return
    }
    setTimePreset(preset)
    const today = new Date()
    if (preset === 'TODAY') {
      const todayStr = format(today, 'yyyy-MM-dd')
      setFormValues((prev) => ({ ...prev, dateHappenFrom: todayStr, dateHappenTo: todayStr }))
    } else if (preset === 'THIS_WEEK') {
      setFormValues((prev) => ({
        ...prev,
        dateHappenFrom: format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd'),
        dateHappenTo: format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd'),
      }))
    } else if (preset === 'THIS_MONTH') {
      setFormValues((prev) => ({
        ...prev,
        dateHappenFrom: format(startOfMonth(today), 'yyyy-MM-dd'),
        dateHappenTo: format(endOfMonth(today), 'yyyy-MM-dd'),
      }))
    }
  }

  // Loại hình sự kiện
  const eventTypes = useMemo(() => extractHistoryEventTypes(events, options), [events, options])
  const selectedTypeIds = formValues.eventTypeIds || []
  const hasMoreEventTypes = eventTypes.length > QUICK_EVENT_TYPE_COUNT
  const eventTypeQuery = normalizeSearch(eventTypeSearch)
  const visibleEventTypes = eventTypes.filter(
    (item, index) =>
      selectedTypeIds.includes(String(item.id)) ||
      (showAllEventTypes
        ? normalizeSearch(item.label).includes(eventTypeQuery)
        : index < QUICK_EVENT_TYPE_COUNT)
  )
  const missingSelectedTypes = selectedTypeIds.filter(
    (id) => !eventTypes.some((item) => String(item.id) === String(id))
  )

  // Mục ĐRL phân cấp Level 0 -> Level 1
  const rootPointCategories = useMemo(() => {
    if (!options?.pointCategories) return []
    const roots = options.pointCategories.filter((pc) => pc.level === 0 || !pc.parentCategoryId)
    return roots.length > 0 ? roots : options.pointCategories.slice(0, 5)
  }, [options?.pointCategories])

  const childPointCategories = useMemo(() => {
    if (!options?.pointCategories) return []
    return options.pointCategories.filter((pc) => pc.level === 1 || Boolean(pc.parentCategoryId))
  }, [options?.pointCategories])

  const selectedPointCategoryIds = formValues.pointCategoryIds || []

  const handleTogglePointCategory = (catId: string) => {
    const isRoot = rootPointCategories.some((r) => String(r.id) === catId)
    setFormValues((prev) => {
      const currentList = (prev.pointCategoryIds || []).map(String)
      if (isRoot) {
        const childIdsOfRoot = childPointCategories
          .filter((cpc) => String(cpc.parentCategoryId) === catId)
          .map((cpc) => String(cpc.id))
        const isAnySelected =
          currentList.includes(catId) || childIdsOfRoot.some((cid) => currentList.includes(cid))

        const next = isAnySelected
          ? currentList.filter((id) => id !== catId && !childIdsOfRoot.includes(id))
          : [...currentList, catId]
        return {
          ...prev,
          pointCategoryIds: next.length > 0 ? next : undefined,
        }
      }

      const childObj = childPointCategories.find((cpc) => String(cpc.id) === catId)
      const parentId = childObj?.parentCategoryId ? String(childObj.parentCategoryId) : null
      let next: string[]
      if (currentList.includes(catId)) {
        next = currentList.filter((id) => id !== catId)
      } else {
        next =
          parentId && !currentList.includes(parentId)
            ? [...currentList, parentId, catId]
            : [...currentList, catId]
      }
      return {
        ...prev,
        pointCategoryIds: next.length > 0 ? next : undefined,
      }
    })
  }

  // SV5T scoped criteria
  const selectedCriteriaIds = formValues.criteriaIds || []
  const criteriaOptions = options?.criterias ?? []
  const criteriaScopes = [...new Set(criteriaOptions.map((item) => item.scope || UNSCOPED))]
  const hasScopedCriteria = criteriaScopes.some((scope) => scope !== UNSCOPED)
  const selectedCriteria = criteriaOptions.filter((item) =>
    selectedCriteriaIds.includes(String(item.id))
  )
  const activeCriteriaScope =
    criteriaScope ||
    (selectedCriteria[0] ? selectedCriteria[0].scope || UNSCOPED : criteriaScopes[0] || '')
  const scopeQuery = normalizeSearch(scopeSearch)
  const matchingScopes = criteriaScopes.filter((scope) =>
    normalizeSearch(criteriaScopeLabel(scope)).includes(scopeQuery)
  )
  const scopeOptions = scopeQuery ? matchingScopes : criteriaScopes

  const criteriaCountsByScope = new Map<string, number>()
  for (const item of selectedCriteria) {
    const scope = item.scope || UNSCOPED
    criteriaCountsByScope.set(scope, (criteriaCountsByScope.get(scope) ?? 0) + 1)
  }
  const otherSelectedScopes = [...criteriaCountsByScope].filter(
    ([scope]) => scope !== activeCriteriaScope
  )
  const visibleCriteria = hasScopedCriteria
    ? criteriaOptions.filter((item) => (item.scope || UNSCOPED) === activeCriteriaScope)
    : criteriaOptions

  const handleToggleCriteria = (critId: string) => {
    if (activeCriteriaScope) setCriteriaScope(activeCriteriaScope)
    setFormValues((prev) => ({
      ...prev,
      criteriaIds: toggleArrayItem(prev.criteriaIds, critId),
    }))
  }

  // Nâng cao (Năm học, Học kỳ, Đơn vị tổ chức)
  const selectedFanpageIds = formValues.fanpageIds || []
  const mergedFanpageOptions = useMemo<FilterOption[]>(() => {
    const map = new Map<string, FilterOption>()
    const seenLabels = new Set<string>()
    for (const item of options?.fanpages ?? []) {
      const id = String(item.id)
      map.set(id, item)
      seenLabels.add(normalizeSearch(item.label))
    }
    for (const org of organizerOptions) {
      const id = String(org.id)
      const norm = normalizeSearch(org.label)
      if (!map.has(id) && !(id.startsWith('name:') && seenLabels.has(norm))) {
        map.set(id, { id: org.id, label: org.label })
        seenLabels.add(norm)
      }
    }
    return Array.from(map.values())
  }, [options?.fanpages, organizerOptions])

  const handleFanpageIdsChange: React.Dispatch<React.SetStateAction<string[]>> = (updater) => {
    setFormValues((prev) => {
      const current = prev.fanpageIds || []
      const next = typeof updater === 'function' ? updater(current) : updater
      return {
        ...prev,
        fanpageIds: next.length > 0 ? next : undefined,
      }
    })
  }

  const handleToggleAdvanced = () => {
    if (isAdvancedOpen) setFanpagePickerOpen(false)
    setIsAdvancedOpen((prev) => {
      const next = !prev
      if (next) {
        setTimeout(() => {
          if (typeof advancedRef.current?.scrollIntoView === 'function') {
            advancedRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' })
          }
        }, 50)
      }
      return next
    })
  }

  const invalidDateRange = Boolean(
    formValues.dateHappenFrom &&
      formValues.dateHappenTo &&
      formValues.dateHappenFrom > formValues.dateHappenTo
  )

  const draftValues = useMemo<HistoryFilterValues>(
    () => ({
      ...formValues,
      academicYear: selectedAcademicYear === 'ALL' ? undefined : selectedAcademicYear,
    }),
    [formValues, selectedAcademicYear]
  )

  const activeCount = useMemo(
    () => countActiveHistoryFilters(draftValues, options, mergedFanpageOptions, events),
    [draftValues, options, mergedFanpageOptions, events]
  )

  const advancedActiveCount = [
    selectedAcademicYear !== 'ALL' ? selectedAcademicYear : null,
    formValues.semesterId && formValues.semesterId !== 'ALL' ? formValues.semesterId : null,
    selectedFanpageIds.length > 0 ? true : null,
  ].filter(Boolean).length

  const hasAnyDraft =
    hasActiveHistoryFilters(draftValues) || timePreset !== null

  const handleReset = () => {
    setFormValues({})
    setSelectedAcademicYear('ALL')
    setTimePreset(null)
    setShowAllEventTypes(false)
    setEventTypeSearch('')
    setCriteriaScope('')
    setScopeSearch('')
    setFanpagePickerOpen(false)
  }

  const handleApply = () => {
    if (invalidDateRange) return
    onApply({
      ...formValues,
      academicYear: selectedAcademicYear !== 'ALL' ? selectedAcademicYear : undefined,
    })
    onClose()
  }

  const getChipClass = (isSelected: boolean) =>
    cn(
      'h-8 rounded-lg border px-3 py-1.5 text-xs font-medium',
      isSelected
        ? 'border-brand-subtle-foreground/30 bg-brand-subtle text-brand-subtle-foreground'
        : 'border-border/70 bg-background text-muted-foreground'
    )

  if (!isOpen) return null

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          setFanpagePickerOpen(false)
          onClose()
        }
      }}
    >
      <SheetContent
        side={isMobile ? 'bottom' : 'right'}
        onEscapeKeyDown={(event) => {
          if (!fanpagePickerOpen) return
          event.preventDefault()
          setFanpagePickerOpen(false)
        }}
        overlayClassName="backdrop-blur-none data-[state=open]:duration-150 data-[state=closed]:duration-150 motion-reduce:animate-none"
        className={cn(
          'p-0 flex flex-col select-none overflow-hidden bg-white dark:bg-card z-50 text-left gap-0 will-change-transform data-[state=open]:duration-150 data-[state=closed]:duration-150 motion-reduce:animate-none [&>button:last-child]:hidden',
          isMobile
            ? 'w-full h-auto max-h-[88dvh] rounded-t-2xl border-t border-border/80 shadow-2xl'
            : 'sm:w-[440px] sm:max-w-[440px] h-full rounded-none border-l border-border/80 shadow-2xl'
        )}
      >
        <div className="pt-2.5 pb-1 sm:hidden flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-border/50 shrink-0 bg-muted/20">
          <div className="flex items-center gap-2">
            <SheetTitle className="font-k2d font-bold text-base sm:text-lg text-foreground tracking-tight">
              Bộ lọc lịch sử tham gia
            </SheetTitle>
            {activeCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-brand-subtle text-brand-subtle-foreground font-bold text-[11px]">
                {activeCount} đang chọn
              </span>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            aria-label="Đóng bộ lọc"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Content */}
        <div className="flex flex-col px-4 sm:px-5 py-4 gap-3 overflow-y-auto overflow-x-hidden custom-scrollbar flex-1 min-h-0 divide-y divide-border/40 [&>*:first-child]:pt-0">
          {/* 1. Thời gian diễn ra */}
          <div className="flex flex-col pt-3.5 gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground/80 block">
                Thời gian diễn ra
              </span>
              {(formValues.dateHappenFrom || formValues.dateHappenTo) && (
                <span className="text-[11px] text-primary font-medium">
                  {formValues.dateHappenFrom && formValues.dateHappenTo
                    ? `${formValues.dateHappenFrom} → ${formValues.dateHappenTo}`
                    : formValues.dateHappenFrom || formValues.dateHappenTo}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              {(
                [
                  ['TODAY', 'Hôm nay'],
                  ['THIS_WEEK', 'Tuần này'],
                  ['THIS_MONTH', 'Tháng này'],
                  ['CUSTOM', 'Tùy chọn...'],
                ] as const
              ).map(([key, label]) => (
                <Button
                  key={key}
                  variant="chip"
                  size="sm"
                  type="button"
                  onClick={() => handleSelectTimePreset(key)}
                  aria-pressed={timePreset === key}
                  className={getChipClass(timePreset === key)}
                >
                  {label}
                </Button>
              ))}
            </div>

            {timePreset === 'CUSTOM' && (
              <div className="grid gap-2 pt-2 min-[360px]:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-1">
                  <label htmlFor={`${dateRangeId}-start`} className="text-xs text-muted-foreground">
                    Từ ngày
                  </label>
                  <DatePicker
                    id={`${dateRangeId}-start`}
                    value={formValues.dateHappenFrom || ''}
                    onChange={(val) =>
                      setFormValues((prev) => ({
                        ...prev,
                        dateHappenFrom: val,
                        dateHappenTo:
                          val && prev.dateHappenTo && val > prev.dateHappenTo
                            ? undefined
                            : prev.dateHappenTo,
                      }))
                    }
                    aria-label="Từ ngày"
                    placeholder="dd/mm/yyyy"
                    className="w-full h-9 text-xs rounded-lg"
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-1">
                  <label htmlFor={`${dateRangeId}-end`} className="text-xs text-muted-foreground">
                    Đến ngày
                  </label>
                  <DatePicker
                    id={`${dateRangeId}-end`}
                    value={formValues.dateHappenTo || ''}
                    onChange={(val) => setFormValues((prev) => ({ ...prev, dateHappenTo: val }))}
                    minDate={formValues.dateHappenFrom}
                    align="end"
                    aria-label="Đến ngày"
                    aria-invalid={invalidDateRange || undefined}
                    aria-describedby={invalidDateRange ? dateRangeErrorId : undefined}
                    placeholder="dd/mm/yyyy"
                    className="w-full h-9 text-xs rounded-lg"
                  />
                </div>
                {invalidDateRange && (
                  <p
                    id={dateRangeErrorId}
                    role="alert"
                    className="text-xs text-destructive min-[360px]:col-span-2"
                  >
                    Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 2. Điểm danh & Minh chứng */}
          <div className="flex flex-col pt-3.5 gap-2">
            <span className="text-xs font-semibold text-foreground/80 block">
              Điểm danh &amp; Minh chứng
            </span>
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              {ATTENDANCE_STATE_OPTIONS.map((opt) => {
                const selected = Boolean(formValues.attendanceStates?.includes(opt.key))
                return (
                  <Button
                    key={opt.key}
                    variant="chip"
                    size="sm"
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setFormValues((prev) => ({
                        ...prev,
                        attendanceStates: toggleArrayItem(prev.attendanceStates, opt.key),
                      }))
                    }
                    className={getChipClass(selected)}
                  >
                    {opt.label}
                  </Button>
                )
              })}
              {ATTENDANCE_MODE_OPTIONS.map((opt) => {
                const selected = Boolean(formValues.attendanceModes?.includes(opt.key))
                return (
                  <Button
                    key={opt.key}
                    variant="chip"
                    size="sm"
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setFormValues((prev) => ({
                        ...prev,
                        attendanceModes: toggleArrayItem(prev.attendanceModes, opt.key),
                      }))
                    }
                    className={getChipClass(selected)}
                  >
                    {opt.label}
                  </Button>
                )
              })}
            </div>
          </div>

          {/* 3. Loại hình sự kiện */}
          <div className="flex flex-col pt-3.5 gap-2">
            <div className="flex min-h-8 items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-foreground/80">Loại hình sự kiện</h3>
              {selectedTypeIds.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={() => setFormValues((prev) => ({ ...prev, eventTypeIds: undefined }))}
                  className="h-8 px-2 text-[11px] text-muted-foreground"
                >
                  Xóa chọn ({selectedTypeIds.length})
                </Button>
              )}
            </div>

            {showAllEventTypes && hasMoreEventTypes && (
              <Input
                type="search"
                aria-label="Tìm loại hình sự kiện"
                placeholder="Tìm loại hình sự kiện..."
                value={eventTypeSearch}
                onChange={(e) => setEventTypeSearch(e.target.value)}
                className="h-9 text-xs"
              />
            )}

            <div
              id={eventTypeListId}
              role="group"
              aria-label="Loại hình sự kiện"
              className={cn(
                'flex flex-wrap gap-1.5 p-0.5 sm:gap-2',
                showAllEventTypes && 'max-h-44 overflow-y-auto'
              )}
            >
              {isLoadingOptions ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-8 w-20 rounded-lg" />
                ))
              ) : (
                [
                  ...visibleEventTypes,
                  ...missingSelectedTypes.map((id) => ({ id, label: `Loại hình #${id}` })),
                ].map(({ id, label }) => {
                  const selected = selectedTypeIds.includes(String(id))
                  return (
                    <Button
                      key={id}
                      type="button"
                      variant="chip"
                      size="sm"
                      aria-pressed={selected}
                      onClick={() =>
                        setFormValues((prev) => ({
                          ...prev,
                          eventTypeIds: toggleArrayItem(prev.eventTypeIds, String(id)),
                        }))
                      }
                      className={cn(getChipClass(selected), 'relative max-w-full pr-7')}
                    >
                      <span className="truncate">{label}</span>
                      {selected && <Check aria-hidden="true" className="absolute right-2 h-3 w-3" />}
                    </Button>
                  )
                })
              )}
            </div>

            {hasMoreEventTypes && (
              <Button
                variant="ghost"
                size="sm"
                type="button"
                aria-expanded={showAllEventTypes}
                aria-controls={eventTypeListId}
                onClick={() => {
                  if (showAllEventTypes) setEventTypeSearch('')
                  setShowAllEventTypes(!showAllEventTypes)
                }}
                className="h-8 w-fit gap-1 px-2 text-xs text-primary"
              >
                {showAllEventTypes ? 'Thu gọn' : 'Xem tất cả loại hình'}
                {showAllEventTypes ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </Button>
            )}
          </div>

          {/* 4. Quyền lợi sinh viên (ĐRL phân cấp + SV5T) */}
          <div className="flex flex-col pt-3.5 gap-3">
            {/* 4.1 Mục Điểm rèn luyện (ĐRL) */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-foreground/80 block">
                Mục Điểm rèn luyện (ĐRL)
              </span>
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                {isLoadingOptions
                  ? Array.from({ length: 4 }).map((_, idx) => (
                      <Skeleton key={idx} className="h-8 w-20 rounded-lg" />
                    ))
                  : rootPointCategories.map((pc) => {
                      const isDirectlySelected = selectedPointCategoryIds.includes(String(pc.id))
                      const hasSelectedChildren = childPointCategories.some(
                        (cpc) =>
                          String(cpc.parentCategoryId) === String(pc.id) &&
                          selectedPointCategoryIds.includes(String(cpc.id))
                      )
                      const isSelected = isDirectlySelected || hasSelectedChildren

                      return (
                        <Tooltip content={pc.note || pc.label} key={pc.id}>
                          <Button
                            variant="chip"
                            size="sm"
                            type="button"
                            onClick={() => handleTogglePointCategory(String(pc.id))}
                            aria-pressed={isSelected}
                            className={getChipClass(isSelected)}
                          >
                            {pc.label}
                          </Button>
                        </Tooltip>
                      )
                    })}
              </div>

              {childPointCategories.length > 0 &&
                (() => {
                  const activeRootIds = rootPointCategories
                    .filter((rpc) => {
                      const rootIdStr = String(rpc.id)
                      return (
                        selectedPointCategoryIds.includes(rootIdStr) ||
                        childPointCategories.some(
                          (cpc) =>
                            String(cpc.parentCategoryId) === rootIdStr &&
                            selectedPointCategoryIds.includes(String(cpc.id))
                        )
                      )
                    })
                    .map((rpc) => String(rpc.id))

                  if (activeRootIds.length === 0) return null
                  const relevantChildren = childPointCategories.filter((cpc) =>
                    activeRootIds.includes(String(cpc.parentCategoryId))
                  )
                  if (relevantChildren.length === 0) return null

                  return (
                    <div className="flex flex-col pt-1.5 pl-1 border-l-2 border-primary/30 gap-1 animate-in fade-in duration-150">
                      <span className="text-[11px] font-medium text-muted-foreground block">
                        Chi tiết theo mục con:
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {relevantChildren.map((cpc) => {
                          const isSubSelected = selectedPointCategoryIds.includes(String(cpc.id))
                          return (
                            <Tooltip content={cpc.note || cpc.label} key={cpc.id}>
                              <Button
                                variant="chip"
                                size="sm"
                                type="button"
                                onClick={() => handleTogglePointCategory(String(cpc.id))}
                                aria-pressed={isSubSelected}
                                className={cn(
                                  'px-2.5 py-1 rounded-lg text-[11px] font-medium border',
                                  isSubSelected
                                    ? 'border-brand-subtle-foreground/30 bg-brand-subtle text-brand-subtle-foreground'
                                    : 'bg-muted/30 text-muted-foreground border-border/60'
                                )}
                              >
                                {cpc.label}
                              </Button>
                            </Tooltip>
                          )
                        })}
                      </div>
                    </div>
                  )
                })()}
            </div>

            {/* 4.2 Sinh viên 5 tốt (SV5T) */}
            <div className="flex flex-col pt-3 border-t border-border/40 gap-2">
              <span className="text-xs font-semibold text-foreground/80 block">
                Sinh viên 5 tốt (SV5T)
              </span>
              {hasScopedCriteria && (
                <div className="flex flex-col gap-2">
                  <label htmlFor={scopeId} className="text-xs font-medium text-muted-foreground">
                    Cấp xét
                  </label>
                  {criteriaScopes.length > SEARCHABLE_SCOPE_COUNT && (
                    <Input
                      type="search"
                      aria-label="Tìm cấp xét"
                      placeholder="Tìm cấp xét..."
                      value={scopeSearch}
                      onChange={(e) => setScopeSearch(e.target.value)}
                      className="h-9 text-xs"
                    />
                  )}
                  <Select
                    value={activeCriteriaScope}
                    onValueChange={(scope) => {
                      setCriteriaScope(scope)
                      setScopeSearch('')
                    }}
                  >
                    <SelectTrigger id={scopeId} className="h-9 text-xs">
                      <SelectValue placeholder="Chọn cấp xét">
                        {activeCriteriaScope ? criteriaScopeLabel(activeCriteriaScope) : undefined}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {scopeOptions.map((scope) => {
                        const count = criteriaCountsByScope.get(scope)
                        return (
                          <SelectItem key={scope} value={scope}>
                            {criteriaScopeLabel(scope)}
                            {count ? ` (${count})` : ''}
                          </SelectItem>
                        )
                      })}
                    </SelectContent>
                  </Select>
                  {otherSelectedScopes.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      Đã chọn ở cấp khác{' '}
                      {otherSelectedScopes
                        .map(([scope, count]) => `${criteriaScopeLabel(scope)} (${count})`)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              )}

              {isLoadingOptions ? (
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <Skeleton key={idx} className="h-8 w-20 rounded-lg" />
                  ))}
                </div>
              ) : (
                visibleCriteria.length > 0 && (
                  <div
                    role="group"
                    aria-label="Tiêu chuẩn SV5T"
                    className="flex flex-wrap items-center gap-1.5 sm:gap-2"
                  >
                    {visibleCriteria.map((c) => {
                      const isSelected = selectedCriteriaIds.includes(String(c.id))
                      return (
                        <Tooltip content={c.note || c.label} key={c.id}>
                          <Button
                            variant="chip"
                            size="sm"
                            type="button"
                            onClick={() => handleToggleCriteria(String(c.id))}
                            aria-pressed={isSelected}
                            className={getChipClass(isSelected)}
                          >
                            {c.label}
                          </Button>
                        </Tooltip>
                      )
                    })}
                  </div>
                )
              )}
            </div>
          </div>

          {/* 5. Nâng cao (Năm học, Học kỳ, Đơn vị tổ chức) */}
          <div ref={advancedRef} className="flex flex-col pt-4 border-t border-border/60 gap-3">
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={handleToggleAdvanced}
              aria-expanded={isAdvancedOpen}
              aria-controls={advancedId}
              className="w-full flex items-center justify-between text-xs font-semibold text-muted-foreground hover:text-foreground py-1.5 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
                <span>Nâng cao (Năm học, Học kỳ, Đơn vị tổ chức)</span>
                {advancedActiveCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-brand-subtle text-brand-subtle-foreground font-bold text-[10px]">
                    · {advancedActiveCount}
                  </span>
                )}
              </div>
              {isAdvancedOpen ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </Button>

            <div
              id={advancedId}
              hidden={!isAdvancedOpen}
              className={`pt-2 gap-3 transition-all ${
                isAdvancedOpen
                  ? 'flex flex-col animate-in fade-in slide-in-from-top-1 duration-150'
                  : 'hidden'
              }`}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Năm học */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-muted-foreground block">
                    Năm học
                  </label>
                  <Select
                    value={selectedAcademicYear}
                    onValueChange={(val) => {
                      setSelectedAcademicYear(val)
                      setFormValues((prev) => ({
                        ...prev,
                        academicYear: val === 'ALL' ? undefined : val,
                        semesterId: undefined,
                      }))
                    }}
                  >
                    <SelectTrigger className="w-full h-9 text-xs rounded-lg">
                      <SelectValue placeholder="Tất cả năm học" />
                    </SelectTrigger>
                    <SelectContent className="z-[70] bg-white dark:bg-card border border-border shadow-xl max-h-56">
                      <SelectItem value="ALL">Tất cả năm học</SelectItem>
                      {(options?.academicYears || []).map((ay) => (
                        <SelectItem key={ay.id} value={String(ay.label || ay.note)}>
                          {ay.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Học kỳ */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-muted-foreground block">
                    Học kỳ
                  </label>
                  <Select
                    value={formValues.semesterId || 'ALL'}
                    onValueChange={(val) =>
                      setFormValues((prev) => ({
                        ...prev,
                        semesterId: val === 'ALL' ? undefined : val,
                      }))
                    }
                  >
                    <SelectTrigger className="w-full h-9 text-xs rounded-lg">
                      <SelectValue placeholder="Tất cả học kỳ" />
                    </SelectTrigger>
                    <SelectContent className="z-[70] bg-white dark:bg-card border border-border shadow-xl max-h-56">
                      <SelectItem value="ALL">Tất cả học kỳ</SelectItem>
                      {availableSemesters.map((s) => (
                        <SelectItem key={s.id} value={String(s.id)}>
                          {s.shortLabel || `HK${s.number === 3 ? 'Hè' : s.number || 1}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <EventFanpageFilter
                options={mergedFanpageOptions}
                selectedIds={selectedFanpageIds}
                open={fanpagePickerOpen}
                onOpenChange={setFanpagePickerOpen}
                onChange={handleFanpageIdsChange}
              />
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="sticky bottom-0 bg-white/95 dark:bg-card/95 backdrop-blur border-t border-border/60 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={handleReset}
            disabled={!hasAnyDraft}
            className={cn(
              'text-xs flex items-center gap-1.5 py-1 transition-colors',
              hasAnyDraft
                ? 'text-muted-foreground hover:text-foreground hover:underline cursor-pointer'
                : 'text-muted-foreground/40 cursor-not-allowed pointer-events-none'
            )}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Xóa bộ lọc {activeCount > 0 ? `(${activeCount})` : ''}</span>
          </Button>

          <Button
            type="button"
            onClick={handleApply}
            disabled={invalidDateRange}
            className="h-9 px-4 rounded-lg text-xs font-semibold shadow-md flex items-center justify-center gap-2 transition-all bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer active:scale-[0.98]"
          >
            <Check className="h-4 w-4" />
            <span>Áp dụng</span>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
