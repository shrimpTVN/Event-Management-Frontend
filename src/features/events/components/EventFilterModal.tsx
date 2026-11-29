import { eventFilterChipItems } from '../utils/eventFilters'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Tooltip } from '@/components/ui/tooltip'
import React, { useState, useEffect, useRef, useMemo, useId } from 'react'
import {
  X,
  RotateCcw,
  Check,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
} from 'lucide-react'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/shared/utils/cn'
import { useQuery } from '@tanstack/react-query'
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns'
import {
  eventFilterOptionsService,
  type EventFilterOptions,
} from '../services/eventFilterOptionsService'
import { resolveAllowedPointCategoryIds } from '../services/eventService'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DatePicker } from '@/components/ui/date-picker'
import { EventFanpageFilter } from './EventFanpageFilter'
import { SV5T_SCOPE_LABELS } from '@/shared/utils/sv5tLabels'

export interface EventFilterFormValues {
  academicYear?: string
  semesterId?: string
  eventTypeId?: string
  fanpageId?: string
  fanpageIds?: string[]
  criteriaId?: string
  pointCategoryId?: string
  status?: string
  dateHappenFrom?: string
  dateHappenTo?: string
  childCategoryIds?: string[]
  childCriteriaIds?: string[]
  onlyMySchool?: boolean
}

interface EventFilterModalProps {
  isOpen: boolean
  onClose: () => void
  initialValues?: EventFilterFormValues
  onApply: (values: EventFilterFormValues) => void
  hideFanpageFilter?: boolean
  hideStatusFilter?: boolean
  hideTermFilter?: boolean
  showStudentQuickFilters?: boolean
  canFilterMySchool?: boolean
  mySchoolLabel?: string
  options?: EventFilterOptions
}

// Preset trạng thái sự kiện (không có chip "Tất cả" - mặc định để trống là tất cả)
const STATUS_CHIPS = [
  { key: 'OPEN_REGISTRATION', label: 'Đang mở đăng ký' },
  { key: 'CLOSED_REGISTRATION', label: 'Đã đóng đăng ký' },
  { key: 'ONGOING', label: 'Đang diễn ra' },
  { key: 'COMPLETED', label: 'Đã kết thúc' },
]

const EMPTY_FILTER_VALUES: EventFilterFormValues = {}
const UNSCOPED = 'UNSCOPED'
const QUICK_EVENT_TYPE_COUNT = 6
const SEARCHABLE_SCOPE_COUNT = 8

const normalizeSearch = (value: string) =>
  value
    .trim()
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')

const criteriaScopeLabel = (scope: string) =>
  scope === UNSCOPED ? 'Chưa phân cấp' : SV5T_SCOPE_LABELS[scope] || scope

export const EventFilterModal: React.FC<EventFilterModalProps> = (props) =>
  props.isOpen ? <EventFilterPanel {...props} /> : null

const EventFilterPanel: React.FC<EventFilterModalProps> = ({
  isOpen,
  onClose,
  initialValues: incomingValues = EMPTY_FILTER_VALUES,
  onApply,
  hideFanpageFilter = false,
  hideStatusFilter = false,
  hideTermFilter = false,
  showStudentQuickFilters = false,
  canFilterMySchool = false,
  mySchoolLabel,
  options: suppliedOptions,
}) => {
  // A parent query refresh must not reset choices in an already-open filter.
  const initialValues = useRef(incomingValues).current
  const isMobile = useMediaQuery('(max-width: 767px)')
  const [formValues, setFormValues] = useState<EventFilterFormValues>(initialValues)
  const [selectedAcademicYear, setSelectedAcademicYear] = useState<string>(
    initialValues.academicYear || 'ALL'
  )
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false)
  const advancedId = useId()
  const [criteriaScope, setCriteriaScope] = useState('')
  const [scopeSearch, setScopeSearch] = useState('')
  const scopeId = useId()
  const dateRangeId = useId()
  const dateRangeErrorId = useId()
  const [timePreset, setTimePreset] = useState<
    'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'CUSTOM' | null
  >(null)

  // Multi-select for Fanpages
  const [selectedFanpageIds, setSelectedFanpageIds] = useState<string[]>(() => {
    if (initialValues.fanpageIds && initialValues.fanpageIds.length > 0) {
      return initialValues.fanpageIds
    }
    return initialValues.fanpageId ? [String(initialValues.fanpageId)] : []
  })

  const [fanpagePickerOpen, setFanpagePickerOpen] = useState(false)
  const [showAllEventTypes, setShowAllEventTypes] = useState(false)
  const [eventTypeSearch, setEventTypeSearch] = useState('')
  const eventTypeListId = useId()

  const advancedRef = useRef<HTMLDivElement>(null)

  const { data: queriedOptions, isLoading: isQueryLoading } = useQuery<EventFilterOptions>({
    queryKey: ['event-filter-options'],
    queryFn: () => eventFilterOptionsService.getFilterOptions(),
    staleTime: 5 * 60 * 1000,
    enabled: isOpen && !suppliedOptions,
  })
  const options = suppliedOptions ?? queriedOptions
  const isLoadingOptions = !suppliedOptions && !options && isQueryLoading

  // Đồng bộ khi mở modal
  useEffect(() => {
    if (isOpen) {
      setFormValues(initialValues)
      setFanpagePickerOpen(false)
      setEventTypeSearch('')

      if (initialValues.fanpageIds && initialValues.fanpageIds.length > 0) {
        setSelectedFanpageIds(initialValues.fanpageIds)
      } else if (initialValues.fanpageId) {
        setSelectedFanpageIds([String(initialValues.fanpageId)])
      } else {
        setSelectedFanpageIds([])
      }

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

      // Tự động mở mục nâng cao nếu người dùng đã có lọc đang bật bên trong mục này
      if (
        (!hideTermFilter && (initialValues.academicYear || initialValues.semesterId)) ||
        (!hideFanpageFilter &&
          (initialValues.fanpageId ||
            (initialValues.fanpageIds && initialValues.fanpageIds.length > 0)))
      ) {
        setIsAdvancedOpen(true)
      }

      // Xác định time preset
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
        (item) => String(item.id) === initialValues.semesterId
      )
      if (semester?.academicYear) setSelectedAcademicYear(semester.academicYear)
    }
  }, [isOpen, initialValues, options?.semesters])

  // Học kỳ lọc theo năm học
  const availableSemesters = useMemo(() => {
    if (!options?.semesters) return []
    if (!selectedAcademicYear || selectedAcademicYear === 'ALL') {
      return options.semesters
    }
    return options.semesters.filter(
      (s) => !s.academicYear || s.academicYear === selectedAcademicYear
    )
  }, [options?.semesters, selectedAcademicYear])

  // Xử lý chọn Preset thời gian (Hỗ trợ click lại để hủy chọn)
  const handleSelectTimePreset = (preset: 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'CUSTOM') => {
    if (timePreset === preset) {
      // Bỏ chọn preset -> Quay lại không giới hạn thời gian (Tất cả)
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
      const weekStartStr = format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd')
      const weekEndStr = format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd')
      setFormValues((prev) => ({ ...prev, dateHappenFrom: weekStartStr, dateHappenTo: weekEndStr }))
    } else if (preset === 'THIS_MONTH') {
      const monthStartStr = format(startOfMonth(today), 'yyyy-MM-dd')
      const monthEndStr = format(endOfMonth(today), 'yyyy-MM-dd')
      setFormValues((prev) => ({
        ...prev,
        dateHappenFrom: monthStartStr,
        dateHappenTo: monthEndStr,
      }))
    }
  }

  // Toggle Chip Trạng thái (Hỗ trợ multi-select)
  const selectedStatuses = useMemo(() => {
    return formValues.status ? formValues.status.split(',').filter(Boolean) : []
  }, [formValues.status])

  const handleToggleStatus = (statusKey: string) => {
    let next: string[]
    if (selectedStatuses.includes(statusKey)) {
      next = selectedStatuses.filter((s) => s !== statusKey)
    } else {
      next = [...selectedStatuses, statusKey]
    }
    setFormValues((prev) => ({
      ...prev,
      status: next.length > 0 ? next.join(',') : undefined,
    }))
  }

  // Toggle Chip Loại hình (Hỗ trợ multi-select)
  const selectedTypeIds = useMemo(() => {
    return formValues.eventTypeId ? formValues.eventTypeId.split(',').filter(Boolean) : []
  }, [formValues.eventTypeId])

  const handleToggleType = (typeId: string) => {
    let next: string[]
    if (selectedTypeIds.includes(typeId)) {
      next = selectedTypeIds.filter((t) => t !== typeId)
    } else {
      next = [...selectedTypeIds, typeId]
    }
    setFormValues((prev) => ({
      ...prev,
      eventTypeId: next.length > 0 ? next.join(',') : undefined,
    }))
  }

  const handleClearTypes = () => {
    setFormValues((prev) => ({ ...prev, eventTypeId: undefined }))
  }

  const eventTypes = options?.eventTypes ?? []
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
    (id) => !eventTypes.some((item) => String(item.id) === id)
  )

  // Tách Point Categories thành 5 Mục lớn (Level 0) và Mục con (Level 1)
  const rootPointCategories = useMemo(() => {
    if (!options?.pointCategories) return []
    const roots = options.pointCategories.filter((pc) => pc.level === 0 || !pc.parentCategoryId)
    return roots.length > 0 ? roots : options.pointCategories.slice(0, 5)
  }, [options?.pointCategories])

  const childPointCategories = useMemo(() => {
    if (!options?.pointCategories) return []
    return options.pointCategories.filter((pc) => pc.level === 1 || Boolean(pc.parentCategoryId))
  }, [options?.pointCategories])

  // Toggle Chip Mục ĐRL (Hỗ trợ multi-select)
  const selectedPointCategoryIds = useMemo(() => {
    return formValues.pointCategoryId ? formValues.pointCategoryId.split(',').filter(Boolean) : []
  }, [formValues.pointCategoryId])

  const handleTogglePointCategory = (catId: string) => {
    const isRoot = rootPointCategories.some((r) => String(r.id) === catId)

    setFormValues((prev) => {
      const currentList = prev.pointCategoryId
        ? prev.pointCategoryId.split(',').filter(Boolean)
        : []

      if (isRoot) {
        // Toggle root: if root or any of its children are selected, clear all of them
        const childIdsOfRoot = childPointCategories
          .filter((cpc) => String(cpc.parentCategoryId) === catId)
          .map((cpc) => String(cpc.id))
        const isAnySelected =
          currentList.includes(catId) || childIdsOfRoot.some((cid) => currentList.includes(cid))

        let next: string[]
        if (isAnySelected) {
          next = currentList.filter((id) => id !== catId && !childIdsOfRoot.includes(id))
        } else {
          next = [...currentList, catId]
        }
        return {
          ...prev,
          pointCategoryId: next.length > 0 ? next.join(',') : undefined,
        }
      } else {
        // Child category toggled (e.g. IV.a)
        const childObj = childPointCategories.find((cpc) => String(cpc.id) === catId)
        const parentId = childObj?.parentCategoryId ? String(childObj.parentCategoryId) : null

        let next: string[]
        if (currentList.includes(catId)) {
          // Unselect child
          next = currentList.filter((id) => id !== catId)
        } else {
          // Select child: add child ID; also keep parentId so child row stays open
          next =
            parentId && !currentList.includes(parentId)
              ? [...currentList, parentId, catId]
              : [...currentList, catId]
        }
        return {
          ...prev,
          pointCategoryId: next.length > 0 ? next.join(',') : undefined,
        }
      }
    })
  }

  // Toggle Chip Tiêu chuẩn SV5T (Hỗ trợ multi-select)
  const selectedCriteriaIds = useMemo(() => {
    return formValues.criteriaId ? formValues.criteriaId.split(',').filter(Boolean) : []
  }, [formValues.criteriaId])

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
    let next: string[]
    if (selectedCriteriaIds.includes(critId)) {
      next = selectedCriteriaIds.filter((id) => id !== critId)
    } else {
      next = [...selectedCriteriaIds, critId]
    }
    setFormValues((prev) => ({
      ...prev,
      criteriaId: next.length > 0 ? next.join(',') : undefined,
    }))
  }

  // Toggle Accordion Nâng cao & Cuộn mượt xuống khi mở
  const handleToggleAdvanced = () => {
    if (isAdvancedOpen) setFanpagePickerOpen(false)
    setIsAdvancedOpen((prev) => {
      const next = !prev
      if (next) {
        setTimeout(() => {
          advancedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
        }, 50)
      }
      return next
    })
  }

  // Reset toàn bộ bộ lọc
  const handleReset = () => {
    setFormValues({})
    setSelectedAcademicYear('ALL')
    setSelectedFanpageIds([])
    setCriteriaScope('')
    setScopeSearch('')
    setTimePreset(null)
    setEventTypeSearch('')
    setShowAllEventTypes(false)
    setFanpagePickerOpen(false)
  }

  // Áp dụng bộ lọc
  const invalidDateRange = Boolean(
    formValues.dateHappenFrom &&
    formValues.dateHappenTo &&
    formValues.dateHappenFrom > formValues.dateHappenTo
  )

  const handleApply = () => {
    if (invalidDateRange) return
    const allChildCriteriaIds = new Set<string>()
    selectedCriteriaIds.forEach((cid) => {
      allChildCriteriaIds.add(cid)
      const found = options?.criterias.find((c) => String(c.id) === cid)
      if (found?.childIds) {
        found.childIds.forEach((id) => allChildCriteriaIds.add(String(id)))
      }
    })

    const allowedPointIds = resolveAllowedPointCategoryIds(
      selectedPointCategoryIds,
      options?.pointCategories
    )

    const finalValues: EventFilterFormValues = {
      ...formValues,
      status: hideStatusFilter ? undefined : formValues.status,
      onlyMySchool:
        showStudentQuickFilters && canFilterMySchool && formValues.onlyMySchool ? true : undefined,
      criteriaId: selectedCriteriaIds.join(',') || undefined,
      fanpageId: hideFanpageFilter ? undefined : selectedFanpageIds[0] || undefined,
      fanpageIds:
        !hideFanpageFilter && selectedFanpageIds.length > 0 ? selectedFanpageIds : undefined,
      academicYear:
        hideTermFilter || selectedAcademicYear === 'ALL' ? undefined : selectedAcademicYear,
      semesterId: hideTermFilter ? undefined : formValues.semesterId,
      childCriteriaIds: allChildCriteriaIds.size > 0 ? Array.from(allChildCriteriaIds) : undefined,
      childCategoryIds: allowedPointIds.size ? [...allowedPointIds].map(String) : undefined,
    }

    onApply(finalValues)
    onClose()
  }

  const draftValues = useMemo(
    () => ({
      ...formValues,
      status: hideStatusFilter ? undefined : formValues.status,
      onlyMySchool:
        showStudentQuickFilters && canFilterMySchool && formValues.onlyMySchool ? true : undefined,
      academicYear:
        hideTermFilter || selectedAcademicYear === 'ALL' ? undefined : selectedAcademicYear,
      semesterId: hideTermFilter ? undefined : formValues.semesterId,
      fanpageId: hideFanpageFilter ? undefined : selectedFanpageIds[0],
      fanpageIds: hideFanpageFilter ? undefined : selectedFanpageIds,
    }),
    [
      formValues,
      hideStatusFilter,
      showStudentQuickFilters,
      canFilterMySchool,
      hideTermFilter,
      selectedAcademicYear,
      hideFanpageFilter,
      selectedFanpageIds,
    ]
  )
  const activeCount = useMemo(
    () => eventFilterChipItems(draftValues, options).length,
    [draftValues, options]
  )

  // Đếm số lượng bộ lọc đang bật bên trong phần Nâng cao
  const advancedActiveCount = [
    !hideTermFilter && selectedAcademicYear !== 'ALL' ? selectedAcademicYear : null,
    !hideTermFilter && formValues.semesterId && formValues.semesterId !== 'ALL'
      ? formValues.semesterId
      : null,
    !hideFanpageFilter && selectedFanpageIds.length > 0 ? true : null,
  ].filter(Boolean).length

  const hasActiveFilters =
    activeCount > 0 ||
    (!hideFanpageFilter && selectedFanpageIds.length > 0) ||
    timePreset !== null ||
    Boolean(formValues.dateHappenFrom) ||
    Boolean(formValues.dateHappenTo) ||
    (!hideTermFilter && Boolean(selectedAcademicYear && selectedAcademicYear !== 'ALL'))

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
        {/* Mobile Swipe Handle Indicator */}
        <div className="pt-2.5 pb-1 sm:hidden flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-border/50 shrink-0 bg-muted/20">
          <div>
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

        {/* Filter Content - Cuộn mượt mà */}
          <div className="flex flex-col px-4 sm:px-5 py-4 gap-3 overflow-y-auto overflow-x-hidden custom-scrollbar flex-1 min-h-0 divide-y divide-border/40 [&>*:first-child]:pt-0">
          {showStudentQuickFilters && canFilterMySchool && (
            <div className="flex flex-col pt-3.5 gap-2">
              <span className="text-xs font-semibold text-foreground/80 block">
                Tùy chọn nhanh
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                <Tooltip
                  content={
                    mySchoolLabel
                      ? `Chỉ sự kiện thuộc ${mySchoolLabel}`
                      : 'Chỉ sự kiện thuộc Trường/Khoa của bạn'
                  }
                >
                  <Button
                    variant="chip"
                    size="sm"
                    type="button"
                    onClick={() =>
                      setFormValues((prev) => ({
                        ...prev,
                        onlyMySchool: prev.onlyMySchool ? undefined : true,
                      }))
                    }
                    aria-pressed={Boolean(formValues.onlyMySchool)}
                    className={getChipClass(Boolean(formValues.onlyMySchool))}
                  >
                    Đúng Trường của tôi
                  </Button>
                </Tooltip>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* 1. Trạng thái (hay dùng nhất - Không cần chip Tất cả)        */}
          {/* ============================================================ */}
          {!hideStatusFilter && (
            <div className="flex flex-col pt-3.5 gap-2">
              <span className="text-xs font-semibold text-foreground/80 block">
                Trạng thái sự kiện
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {STATUS_CHIPS.map((chip) => {
                  const isSelected = selectedStatuses.includes(chip.key)
                  return (
                    <Button
                      variant="chip"
                      size="sm"
                      key={chip.key}
                      type="button"
                      onClick={() => handleToggleStatus(chip.key)}
                      aria-pressed={isSelected}
                      className={getChipClass(isSelected)}
                    >
                      {chip.label}
                    </Button>
                  )
                })}
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* 2. Thời gian tổ chức (Chip nhanh + Xổ Date Range ngay bên dưới) */}
          {/* ============================================================ */}
          <div className="flex flex-col pt-3.5 gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground/80 block">Thời gian</span>
              {(formValues.dateHappenFrom || formValues.dateHappenTo) && (
                <span className="text-[11px] text-primary font-medium">
                  {formValues.dateHappenFrom && formValues.dateHappenTo
                    ? `${formValues.dateHappenFrom} → ${formValues.dateHappenTo}`
                    : formValues.dateHappenFrom || formValues.dateHappenTo}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <Button
                variant="chip"
                size="sm"
                type="button"
                onClick={() => handleSelectTimePreset('TODAY')}
                aria-pressed={timePreset === 'TODAY'}
                className={getChipClass(timePreset === 'TODAY')}
              >
                Hôm nay
              </Button>
              <Button
                variant="chip"
                size="sm"
                type="button"
                onClick={() => handleSelectTimePreset('THIS_WEEK')}
                aria-pressed={timePreset === 'THIS_WEEK'}
                className={getChipClass(timePreset === 'THIS_WEEK')}
              >
                Tuần này
              </Button>
              <Button
                variant="chip"
                size="sm"
                type="button"
                onClick={() => handleSelectTimePreset('THIS_MONTH')}
                aria-pressed={timePreset === 'THIS_MONTH'}
                className={getChipClass(timePreset === 'THIS_MONTH')}
              >
                Tháng này
              </Button>
              <Button
                variant="chip"
                size="sm"
                type="button"
                onClick={() => handleSelectTimePreset('CUSTOM')}
                aria-pressed={timePreset === 'CUSTOM'}
                className={getChipClass(timePreset === 'CUSTOM')}
              >
                Tùy chọn...
              </Button>
            </div>

            {/* Xổ Date Range Picker thanh mảnh ngay bên dưới khi chọn Tùy chọn */}
            {timePreset === 'CUSTOM' && (
              <div className="grid gap-2 pt-2 min-[360px]:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-1">
                  <label htmlFor={`${dateRangeId}-start`} className="text-xs text-muted-foreground">
                    Ngày bắt đầu
                  </label>
                  <DatePicker
                    id={`${dateRangeId}-start`}
                    value={formValues.dateHappenFrom || ''}
                    onChange={(val) => setFormValues((prev) => ({
                      ...prev,
                      dateHappenFrom: val,
                      dateHappenTo: val && prev.dateHappenTo && val > prev.dateHappenTo
                        ? undefined
                        : prev.dateHappenTo,
                    }))}
                    aria-label="Ngày bắt đầu"
                    placeholder="dd/mm/yyyy"
                    className="w-full h-9 text-xs rounded-lg"
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-1">
                  <label htmlFor={`${dateRangeId}-end`} className="text-xs text-muted-foreground">
                    Ngày kết thúc
                  </label>
                  <DatePicker
                    id={`${dateRangeId}-end`}
                    value={formValues.dateHappenTo || ''}
                    onChange={(val) => setFormValues((prev) => ({ ...prev, dateHappenTo: val }))}
                    minDate={formValues.dateHappenFrom}
                    align="end"
                    aria-label="Ngày kết thúc"
                    aria-invalid={invalidDateRange || undefined}
                    aria-describedby={invalidDateRange ? dateRangeErrorId : undefined}
                    placeholder="dd/mm/yyyy"
                    className="w-full h-9 text-xs rounded-lg"
                  />
                </div>
                {invalidDateRange && (
                  <p id={dateRangeErrorId} role="alert" className="text-xs text-destructive min-[360px]:col-span-2">
                    Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* ============================================================ */}
          <div className="flex flex-col gap-2 pt-3.5">
            <div className="flex min-h-8 items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-foreground/80">Loại hình sự kiện</h3>
              {selectedTypeIds.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={handleClearTypes}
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
                  ...missingSelectedTypes.map((id) => ({ id, label: 'Loại hình #' + id })),
                ].map(({ id, label }) => {
                  const selected = selectedTypeIds.includes(String(id))
                  return (
                    <Button
                      key={id}
                      type="button"
                      variant="chip"
                      size="sm"
                      aria-pressed={selected}
                      onClick={() => handleToggleType(String(id))}
                      className={cn(getChipClass(selected), 'relative max-w-full pr-7')}
                    >
                      <span className="truncate">{label}</span>
                      {selected && <Check aria-hidden="true" className="absolute right-2 h-3 w-3" />}
                    </Button>
                  )
                })
              )}
            </div>
            {showAllEventTypes && eventTypeQuery &&
              !eventTypes.some((item) => normalizeSearch(item.label).includes(eventTypeQuery)) && (
                <p className="text-xs text-muted-foreground">Không tìm thấy loại hình phù hợp.</p>
              )}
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
                {showAllEventTypes ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </Button>
            )}
          </div>

          {/* ============================================================ */}
          {/* 4. Quyền lợi sinh viên (Mục ĐRL I-V và Tiêu chuẩn SV5T)       */}
          {/* ============================================================ */}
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

              {/* Nếu có mục con chi tiết (I.a, I.b...) và người dùng đang chọn mục lớn */}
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
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                                  isSubSelected
                                    ? 'border-brand-subtle-foreground/30 bg-brand-subtle text-brand-subtle-foreground'
                                    : 'bg-muted/30 text-muted-foreground border-border/60'
                                }`}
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

            <div className="flex flex-col pt-3 pb-3 border-t border-border/40 gap-2">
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
                            {criteriaScopeLabel(scope)}{count ? ` (${count})` : ''}
                          </SelectItem>
                        )
                      })}
                    </SelectContent>
                  </Select>
                  {scopeQuery && matchingScopes.length === 0 && (
                    <p className="text-xs text-muted-foreground">Không tìm thấy cấp xét phù hợp.</p>
                  )}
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

          {/* ============================================================ */}
          {/* 5. Đơn vị tổ chức / Nâng cao                                  */}
          {/* ============================================================ */}
          {hideTermFilter && !hideFanpageFilter ? (
            <div className="flex flex-col pt-3.5 gap-2">
              <EventFanpageFilter
                options={options?.fanpages}
                selectedIds={selectedFanpageIds}
                open={fanpagePickerOpen}
                onOpenChange={setFanpagePickerOpen}
                onChange={setSelectedFanpageIds}
              />
            </div>
          ) : !hideTermFilter ? (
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
                  <span>
                    {hideFanpageFilter
                      ? 'Nâng cao (Năm học, Học kỳ)'
                      : 'Nâng cao (Năm học, Học kỳ, Đơn vị tổ chức)'}
                  </span>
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

                {!hideFanpageFilter && (
                  <EventFanpageFilter
                    options={options?.fanpages}
                    selectedIds={selectedFanpageIds}
                    open={fanpagePickerOpen}
                    onOpenChange={setFanpagePickerOpen}
                    onChange={setSelectedFanpageIds}
                  />
                )}
              </div>
            </div>
          ) : null}
        </div>

        {/* Sticky Footer */}
        <div className="sticky bottom-0 bg-white/95 dark:bg-card/95 backdrop-blur border-t border-border/60 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={handleReset}
            disabled={!hasActiveFilters}
            className={`text-xs flex items-center gap-1.5 py-1 transition-colors ${
              hasActiveFilters
                ? 'text-muted-foreground hover:text-foreground hover:underline cursor-pointer'
                : 'text-muted-foreground/40 cursor-not-allowed pointer-events-none'
            }`}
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

export const EventFilterDrawer = EventFilterModal
