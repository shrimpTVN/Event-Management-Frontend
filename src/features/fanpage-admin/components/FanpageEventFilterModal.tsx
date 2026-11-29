import React, { useEffect, useId, useMemo, useState } from 'react'
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns'
import { Check, ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { cn } from '@/shared/utils/cn'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tooltip } from '@/components/ui/tooltip'
import { DatePicker } from '@/components/ui/date-picker'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { EventFilterOptions } from '@/features/events'
import { SV5T_SCOPE_LABELS } from '@/shared/utils/sv5tLabels'
import {
  countActiveFanpageFilters,
  normalizeAcademicYear,
  type AttendanceFilter,
  type CapacityFilter,
  type FanpageEventFilterValues,
  type RestrictionFilter,
} from '../utils/fanpageEventFilters'

interface FanpageEventFilterModalProps {
  isOpen: boolean
  onClose: () => void
  initialValues?: FanpageEventFilterValues
  onApply: (values: FanpageEventFilterValues) => void
  options?: EventFilterOptions
}

const CAPACITY_OPTIONS: { key: CapacityFilter; label: string }[] = [
  { key: 'AVAILABLE', label: 'Còn chỗ' },
  { key: 'ALMOST_FULL', label: 'Sắp đầy (≥90%)' },
  { key: 'FULL', label: 'Đã đủ chỗ' },
]

const ATTENDANCE_OPTIONS: { key: AttendanceFilter; label: string }[] = [
  { key: 'SELF_CHECK', label: 'Tự điểm danh' },
  { key: 'MANUAL', label: 'BTC điểm danh' },
]

const RESTRICTION_OPTIONS: { key: RestrictionFilter; label: string }[] = [
  { key: 'SCHOOL_ONLY', label: 'Giới hạn theo Trường' },
  { key: 'GENDER_QUOTA', label: 'Giới hạn Nam / Nữ' },
]

const QUICK_EVENT_TYPE_COUNT = 6
const UNSCOPED = 'UNSCOPED'

const normalizeSearch = (value: string) =>
  value
    .trim()
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')

export const FanpageEventFilterModal: React.FC<FanpageEventFilterModalProps> = ({
  isOpen,
  onClose,
  initialValues = {},
  onApply,
  options,
}) => {
  if (!isOpen) return null

  return (
    <FanpageEventFilterPanel
      isOpen={isOpen}
      onClose={onClose}
      initialValues={initialValues}
      onApply={onApply}
      options={options}
    />
  )
}

const FanpageEventFilterPanel: React.FC<FanpageEventFilterModalProps> = ({
  isOpen,
  onClose,
  initialValues = {},
  onApply,
  options,
}) => {
  const isMobile = useMediaQuery('(max-width: 767px)')
  const dateRangeId = useId()
  const dateRangeErrorId = useId()
  const benefitsId = useId()
  const scopeId = useId()
  const eventTypeListId = useId()

  const [formValues, setFormValues] = useState<FanpageEventFilterValues>(initialValues)
  const [timePreset, setTimePreset] = useState<'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'CUSTOM' | null>(
    null
  )
  const [showAllEventTypes, setShowAllEventTypes] = useState(false)
  const [eventTypeSearch, setEventTypeSearch] = useState('')
  const [isBenefitsOpen, setIsBenefitsOpen] = useState(() =>
    Boolean(initialValues.pointCategoryIds?.length || initialValues.criteriaIds?.length)
  )
  const [criteriaScope, setCriteriaScope] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setFormValues(initialValues)
    setEventTypeSearch('')
    setIsBenefitsOpen(
      Boolean(initialValues.pointCategoryIds?.length || initialValues.criteriaIds?.length)
    )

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

  const selectedAcademicYear = formValues.academicYear || 'ALL'

  const availableSemesters = useMemo(() => {
    const semesters = options?.semesters ?? []
    if (!selectedAcademicYear || selectedAcademicYear === 'ALL') return semesters
    const targetNorm = normalizeAcademicYear(selectedAcademicYear)
    return semesters.filter(
      (s) => !s.academicYear || normalizeAcademicYear(s.academicYear) === targetNorm
    )
  }, [options?.semesters, selectedAcademicYear])

  const invalidDateRange = Boolean(
    formValues.dateHappenFrom &&
      formValues.dateHappenTo &&
      formValues.dateHappenTo < formValues.dateHappenFrom
  )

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

  const selectedTypeIds = formValues.eventTypeIds ?? []
  const handleToggleType = (id: string) => {
    const next = selectedTypeIds.includes(id)
      ? selectedTypeIds.filter((item) => item !== id)
      : [...selectedTypeIds, id]
    setFormValues((prev) => ({ ...prev, eventTypeIds: next.length ? next : undefined }))
  }

  const eventTypes = options?.eventTypes ?? []
  const hasMoreEventTypes = eventTypes.length > QUICK_EVENT_TYPE_COUNT
  const eventTypeQuery = normalizeSearch(eventTypeSearch)
  const visibleEventTypes = useMemo(() => {
    if (!showAllEventTypes) return eventTypes.slice(0, QUICK_EVENT_TYPE_COUNT)
    if (!eventTypeQuery) return eventTypes
    return eventTypes.filter((item) => normalizeSearch(item.label).includes(eventTypeQuery))
  }, [eventTypes, showAllEventTypes, eventTypeQuery])

  const selectedRestrictions = formValues.restrictions ?? []
  const handleToggleRestriction = (key: RestrictionFilter) => {
    const next = selectedRestrictions.includes(key)
      ? selectedRestrictions.filter((item) => item !== key)
      : [...selectedRestrictions, key]
    setFormValues((prev) => ({ ...prev, restrictions: next.length ? next : undefined }))
  }

  // ĐRL parent / child categories (Level 0 = Mục lớn I-V, Level 1 = Mục con I.a, I.b...)
  const rootPointCategories = useMemo(() => {
    if (!options?.pointCategories) return []
    const roots = options.pointCategories.filter((pc) => pc.level === 0 || !pc.parentCategoryId)
    return roots.length > 0 ? roots : options.pointCategories.slice(0, 5)
  }, [options?.pointCategories])

  const childPointCategories = useMemo(() => {
    if (!options?.pointCategories) return []
    return options.pointCategories.filter((pc) => pc.level === 1 || Boolean(pc.parentCategoryId))
  }, [options?.pointCategories])

  const selectedPointCategoryIds = formValues.pointCategoryIds ?? []
  const handleTogglePointCategory = (catId: string) => {
    const isRoot = rootPointCategories.some((r) => String(r.id) === catId)

    setFormValues((prev) => {
      const currentList = prev.pointCategoryIds ?? []

      if (isRoot) {
        const childIdsOfRoot = childPointCategories
          .filter((cpc) => String(cpc.parentCategoryId) === catId)
          .map((cpc) => String(cpc.id))
        const isAnySelected =
          currentList.includes(catId) || childIdsOfRoot.some((cid) => currentList.includes(cid))

        const next = isAnySelected
          ? currentList.filter((id) => id !== catId && !childIdsOfRoot.includes(id))
          : [...currentList, catId]

        return { ...prev, pointCategoryIds: next.length ? next : undefined }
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

      return { ...prev, pointCategoryIds: next.length ? next : undefined }
    })
  }

  // SV5T criteria grouped optionally by scope (đồng bộ với EventFilterModal bên sinh viên)
  const allCriterias = options?.criterias ?? []
  const criteriaScopes = useMemo(
    () => [...new Set(allCriterias.map((c) => c.scope || UNSCOPED))],
    [allCriterias]
  )
  const hasScopedCriteria = criteriaScopes.some((scope) => scope !== UNSCOPED)
  const selectedCriteriaIds = formValues.criteriaIds ?? []
  const selectedCriteria = useMemo(
    () => allCriterias.filter((c) => selectedCriteriaIds.includes(String(c.id))),
    [allCriterias, selectedCriteriaIds]
  )
  const activeCriteriaScope =
    criteriaScope || (selectedCriteria[0] ? selectedCriteria[0].scope || UNSCOPED : '')
  const criteriaCountsByScope = useMemo(() => {
    const map = new Map<string, number>()
    for (const item of selectedCriteria) {
      const scope = item.scope || UNSCOPED
      map.set(scope, (map.get(scope) ?? 0) + 1)
    }
    return map
  }, [selectedCriteria])
  const otherSelectedScopes = [...criteriaCountsByScope].filter(
    ([scope]) => scope !== activeCriteriaScope
  )
  const visibleCriteria = useMemo(
    () =>
      hasScopedCriteria
        ? allCriterias.filter((c) => (c.scope || UNSCOPED) === activeCriteriaScope)
        : allCriterias,
    [allCriterias, hasScopedCriteria, activeCriteriaScope]
  )
  const handleToggleCriteria = (id: string) => {
    if (activeCriteriaScope) setCriteriaScope(activeCriteriaScope)
    const next = selectedCriteriaIds.includes(id)
      ? selectedCriteriaIds.filter((item) => item !== id)
      : [...selectedCriteriaIds, id]
    setFormValues((prev) => ({ ...prev, criteriaIds: next.length ? next : undefined }))
  }

  const activeCount = useMemo(
    () => countActiveFanpageFilters(formValues, options),
    [formValues, options]
  )
  const benefitActiveCount = selectedPointCategoryIds.length + selectedCriteriaIds.length

  const handleReset = () => {
    setFormValues({})
    setCriteriaScope('')
    setTimePreset(null)
    setEventTypeSearch('')
  }

  const handleApply = () => {
    if (invalidDateRange) return
    onApply(formValues)
    onClose()
  }

  const getChipClass = (isSelected: boolean) =>
    cn(
      'h-8 rounded-lg border px-3 py-1.5 text-xs font-medium',
      isSelected
        ? 'border-brand-subtle-foreground/30 bg-brand-subtle text-brand-subtle-foreground'
        : 'border-border/70 bg-background text-muted-foreground'
    )

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side={isMobile ? 'bottom' : 'right'}
        overlayClassName="backdrop-blur-none data-[state=open]:duration-150 data-[state=closed]:duration-150 motion-reduce:animate-none"
        className={cn(
          'p-0 flex flex-col select-none overflow-hidden bg-white dark:bg-card z-50 text-left gap-0 will-change-transform data-[state=open]:duration-150 data-[state=closed]:duration-150 motion-reduce:animate-none [&>button:last-child]:hidden',
          isMobile
            ? 'w-full h-auto max-h-[88dvh] rounded-t-2xl border-t border-border/80 shadow-2xl'
            : 'sm:w-[440px] sm:max-w-[440px] h-full rounded-none border-l border-border/80 shadow-2xl'
        )}
      >
        {/* Mobile Swipe Handle */}
        <div className="pt-2.5 pb-1 sm:hidden flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-border/50 shrink-0 bg-muted/20">
          <div className="flex items-center gap-2">
            <SheetTitle className="font-k2d font-bold text-base sm:text-lg text-foreground tracking-tight">
              Bộ lọc sự kiện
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

        {/* Filter Content */}
        <div className="flex flex-col px-4 sm:px-5 py-4 gap-3.5 overflow-y-auto overflow-x-hidden custom-scrollbar flex-1 min-h-0 divide-y divide-border/40 [&>*:first-child]:pt-0">
          {/* 1. Năm học & Học kỳ (Ưu tiên cao nhất cho quản lý Fanpage) */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-foreground/80 block">
              Năm học & Học kỳ
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-muted-foreground block">
                  Năm học
                </label>
                <Select
                  value={selectedAcademicYear}
                  onValueChange={(val) =>
                    setFormValues((prev) => ({
                      ...prev,
                      academicYear: val === 'ALL' ? undefined : val,
                      semesterId: undefined,
                    }))
                  }
                >
                  <SelectTrigger aria-label="Năm học" className="w-full h-9 text-xs rounded-lg">
                    <SelectValue placeholder="Tất cả năm học" />
                  </SelectTrigger>
                  <SelectContent className="z-[70] bg-white dark:bg-card border border-border shadow-xl max-h-56">
                    <SelectItem value="ALL">Tất cả năm học</SelectItem>
                    {(options?.academicYears ?? []).map((ay) => (
                      <SelectItem key={ay.id} value={String(ay.label || ay.note)}>
                        {ay.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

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
                  <SelectTrigger aria-label="Học kỳ" className="w-full h-9 text-xs rounded-lg">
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
          </div>

          {/* 2. Thời gian diễn ra */}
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

          {/* 3. Loại hình sự kiện */}
          {eventTypes.length > 0 && (
            <div className="flex flex-col gap-2 pt-3.5">
              <div className="flex min-h-7 items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground/80">Loại hình sự kiện</span>
                {selectedTypeIds.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    onClick={() => setFormValues((prev) => ({ ...prev, eventTypeIds: undefined }))}
                    className="h-7 px-2 text-[11px] text-muted-foreground"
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
                  'flex flex-wrap gap-1.5 sm:gap-2',
                  showAllEventTypes && 'max-h-44 overflow-y-auto'
                )}
              >
                {visibleEventTypes.map(({ id, label }) => {
                  const selected = selectedTypeIds.includes(String(id))
                  return (
                    <Button
                      key={id}
                      type="button"
                      variant="chip"
                      size="sm"
                      aria-pressed={selected}
                      onClick={() => handleToggleType(String(id))}
                      className={cn(getChipClass(selected), 'relative max-w-full', selected && 'pr-7')}
                    >
                      <span className="truncate">{label}</span>
                      {selected && <Check aria-hidden="true" className="absolute right-2 h-3 w-3" />}
                    </Button>
                  )
                })}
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
                  className="h-7 w-fit gap-1 px-2 text-xs text-primary"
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
          )}

          {/* 4. Tình trạng chỗ đăng ký */}
          <div className="flex flex-col pt-3.5 gap-2">
            <span className="text-xs font-semibold text-foreground/80 block">
              Tình trạng chỗ đăng ký
            </span>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {CAPACITY_OPTIONS.map(({ key, label }) => {
                const selected = formValues.capacityState === key
                return (
                  <Button
                    key={key}
                    variant="chip"
                    size="sm"
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setFormValues((prev) => ({
                        ...prev,
                        capacityState: prev.capacityState === key ? undefined : key,
                      }))
                    }
                    className={getChipClass(selected)}
                  >
                    {label}
                  </Button>
                )
              })}
            </div>
          </div>

          {/* 5. Cấu hình vận hành (Điểm danh & Giới hạn đối tượng) */}
          <div className="flex flex-col pt-3.5 gap-3">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-foreground/80 block">
                Phương thức điểm danh
              </span>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {ATTENDANCE_OPTIONS.map(({ key, label }) => {
                  const selected = formValues.attendanceMode === key
                  return (
                    <Button
                      key={key}
                      variant="chip"
                      size="sm"
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setFormValues((prev) => ({
                          ...prev,
                          attendanceMode: prev.attendanceMode === key ? undefined : key,
                        }))
                      }
                      className={getChipClass(selected)}
                    >
                      {label}
                    </Button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-foreground/80 block">
                Giới hạn đối tượng
              </span>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {RESTRICTION_OPTIONS.map(({ key, label }) => {
                  const selected = selectedRestrictions.includes(key)
                  return (
                    <Button
                      key={key}
                      variant="chip"
                      size="sm"
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleToggleRestriction(key)}
                      className={getChipClass(selected)}
                    >
                      {label}
                    </Button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* 6. Quyền lợi sinh viên (ĐRL & SV5T - Thu gọn gọn gàng) */}
          {(rootPointCategories.length > 0 || allCriterias.length > 0) && (
            <div className="flex flex-col pt-3.5 gap-2.5">
              <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={() => setIsBenefitsOpen((prev) => !prev)}
                aria-expanded={isBenefitsOpen}
                aria-controls={benefitsId}
                className="w-full flex items-center justify-between text-xs font-semibold text-muted-foreground hover:text-foreground py-1 px-0 cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
                  <span>Quyền lợi sinh viên (ĐRL & SV5T)</span>
                  {benefitActiveCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-brand-subtle text-brand-subtle-foreground font-bold text-[10px]">
                      · {benefitActiveCount}
                    </span>
                  )}
                </div>
                {isBenefitsOpen ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>

              <div
                id={benefitsId}
                hidden={!isBenefitsOpen}
                className={cn(isBenefitsOpen ? 'flex flex-col gap-3 pt-1' : 'hidden')}
              >
                {rootPointCategories.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Mục Điểm rèn luyện (ĐRL)
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {rootPointCategories.map((pc) => {
                        const rootIdStr = String(pc.id)
                        const isDirectlySelected = selectedPointCategoryIds.includes(rootIdStr)
                        const hasSelectedChildren = childPointCategories.some(
                          (cpc) =>
                            String(cpc.parentCategoryId) === rootIdStr &&
                            selectedPointCategoryIds.includes(String(cpc.id))
                        )
                        const isSelected = isDirectlySelected || hasSelectedChildren
                        return (
                          <Tooltip content={pc.note || pc.label} key={pc.id}>
                            <Button
                              variant="chip"
                              size="sm"
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => handleTogglePointCategory(rootIdStr)}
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
                        if (!activeRootIds.length) return null
                        const relevantChildren = childPointCategories.filter((cpc) =>
                          activeRootIds.includes(String(cpc.parentCategoryId))
                        )
                        if (!relevantChildren.length) return null
                        return (
                          <div className="flex flex-col pt-1.5 pl-2 border-l-2 border-primary/30 gap-1.5 animate-in fade-in duration-150">
                            <span className="text-[11px] font-medium text-muted-foreground block">
                              Chi tiết theo mục con:
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {relevantChildren.map((cpc) => {
                                const isSubSelected = selectedPointCategoryIds.includes(String(cpc.id))
                                return (
                                  <Tooltip content={cpc.note || cpc.label} key={cpc.id}>
                                    <Button
                                      variant="chip"
                                      size="sm"
                                      type="button"
                                      aria-pressed={isSubSelected}
                                      onClick={() => handleTogglePointCategory(String(cpc.id))}
                                      className={cn(
                                        'px-2.5 py-1 rounded-lg text-[11px] font-medium border h-7',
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
                )}

                {allCriterias.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Sinh viên 5 tốt (SV5T)
                    </span>
                    {hasScopedCriteria && (
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor={scopeId} className="text-[11px] font-medium text-muted-foreground">
                          Cấp xét
                        </label>
                        <Select value={activeCriteriaScope} onValueChange={setCriteriaScope}>
                          <SelectTrigger id={scopeId} className="h-9 text-xs">
                            <SelectValue placeholder="Chọn cấp xét" />
                          </SelectTrigger>
                          <SelectContent className="z-[70]">
                            {criteriaScopes.map((scope) => {
                              const count = criteriaCountsByScope.get(scope)
                              return (
                                <SelectItem key={scope} value={scope}>
                                  {scope === UNSCOPED
                                    ? 'Chưa phân cấp'
                                    : SV5T_SCOPE_LABELS[scope] || scope}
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
                              .map(
                                ([scope, count]) =>
                                  `${scope === UNSCOPED ? 'Chưa phân cấp' : SV5T_SCOPE_LABELS[scope] || scope} (${count})`
                              )
                              .join(' · ')}
                          </p>
                        )}
                      </div>
                    )}
                    {visibleCriteria.length > 0 && (
                      <div
                        role="group"
                        aria-label="Tiêu chuẩn SV5T"
                        className="flex flex-wrap items-center gap-1.5"
                      >
                        {visibleCriteria.map((c) => {
                          const isSelected = selectedCriteriaIds.includes(String(c.id))
                          return (
                            <Tooltip content={c.note || c.label} key={c.id}>
                              <Button
                                variant="chip"
                                size="sm"
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => handleToggleCriteria(String(c.id))}
                                className={getChipClass(isSelected)}
                              >
                                {c.label}
                              </Button>
                            </Tooltip>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="sticky bottom-0 bg-white/95 dark:bg-card/95 backdrop-blur border-t border-border/60 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={handleReset}
            disabled={activeCount === 0}
            className={cn(
              'text-xs flex items-center gap-1.5 py-1 transition-colors',
              activeCount > 0
                ? 'text-muted-foreground hover:text-foreground hover:underline cursor-pointer'
                : 'text-muted-foreground/40 cursor-not-allowed pointer-events-none'
            )}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Đặt lại {activeCount > 0 ? `(${activeCount})` : ''}</span>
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
