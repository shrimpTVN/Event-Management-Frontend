import { Tooltip } from '@/components/ui/tooltip'
import React, { useState, useMemo, useRef } from 'react'
import { ListPagination } from '@/shared/components/ListPagination'
import { useClientPagination, type PaginationUrlState } from '@/shared/hooks/useClientPagination'
import {
  Search,
  SlidersHorizontal,
  X,
  ChevronRight,
  Plus,
  MapPin,
  Clock,
  RotateCcw,
  Pencil,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  MoreHorizontal,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { cn } from '@/shared/utils/cn'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from '@/components/ui/sheet'
import { MobileFilterSheet } from '@/shared/components/MobileFilterSheet'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { eventFilterOptionsService, type EventFilterOptions } from '@/features/events'
import type { AdminEvent } from '../types/fanpageAdmin.types'
import { EventRegistrationTotals } from './EventRegistrationTotals'
import { adminEventActions, adminEventState, adminEventTiming } from '../utils/adminEventState'
import { FanpageEventFilterModal } from './FanpageEventFilterModal'
import {
  buildActiveFanpageFilterChips,
  countActiveFanpageFilters,
  filterAdminEvents,
  type FanpageEventFilterValues,
} from '../utils/fanpageEventFilters'
import { useTimeBoundary } from '@/shared/hooks/useTimeBoundary'
import { nextTimeBoundary } from '@/shared/utils/registrationEligibility'
import { MOCK_ADMIN_EVENTS } from '../services/fanpageAdminService'

// Định dạng thời gian: "04/11/2026 · 07:00" (không hiển thị "07:00 - 07:00" khi giờ bắt đầu và kết thúc giống nhau)
function formatEventTime(dateStart: string, timeStart: string, timeEnd: string): string {
  let datePart: string
  const match = dateStart.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (match) {
    const [, yyyy, mm, dd] = match
    datePart = `${dd}/${mm}/${yyyy}`
  } else {
    const d = new Date(dateStart)
    if (!isNaN(d.getTime())) {
      const pad = (n: number) => n.toString().padStart(2, '0')
      datePart = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
    } else {
      datePart = dateStart
    }
  }

  const cleanStart = (timeStart || '').trim()
  const cleanEnd = (timeEnd || '').trim()
  const timePart = !cleanEnd || cleanStart === cleanEnd ? cleanStart : `${cleanStart} - ${cleanEnd}`

  return timePart ? `${datePart} · ${timePart}` : datePart
}

// Lọc bỏ emoji trong tên sự kiện nếu có
function cleanEventName(name: string): string {
  return name.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim()
}

function managementEventUrl(event: AdminEvent): string {
  const params = new URLSearchParams({
    fanpageId: String(event.fanpageId),
    tab: 'event-detail',
    eventId: String(event.id),
  })
  return `/fanpage/workspace?${params}`
}

interface FanpageEventListViewProps {
  paginationUrl?: PaginationUrlState
  events?: AdminEvent[]
  isLoading?: boolean
  onCreateEventClick?: () => void
  onEventClick?: (eventId: string) => void
  onEditClick?: (event: AdminEvent) => void
}

export const FanpageEventListView: React.FC<FanpageEventListViewProps> = ({
  events = MOCK_ADMIN_EVENTS,
  isLoading = false,
  onCreateEventClick,
  onEventClick,
  onEditClick,
  paginationUrl,
}) => {
  const isMobile = useMediaQuery('(max-width: 767px)')
  const tableRef = useRef<HTMLDivElement>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [dateSort, setDateSort] = useState<'asc' | 'desc' | null>(null)
  const [activeStatusTab, setActiveStatusTab] = useState<string>('ALL')
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [drawerFilterValues, setDrawerFilterValues] = useState<FanpageEventFilterValues>({})
  const desktopColumns =
    activeStatusTab === 'COMPLETED'
      ? 'grid-cols-[minmax(0,1.3fr)_minmax(0,1.25fr)_116px_68px] gap-x-2.5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1.2fr)_165px_80px] xl:gap-x-4'
      : 'grid-cols-[minmax(0,1.15fr)_minmax(0,1.35fr)_104px_104px_68px] gap-x-2 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1.15fr)_150px_132px_80px] xl:gap-x-4'

  const openEventLink = (event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    event.stopPropagation()
    if (
      onEventClick &&
      event.button === 0 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      event.preventDefault()
      onEventClick(id)
    }
  }

  // Sử dụng trực tiếp registeredCount từ BE (GET /events/fanpage/{id} đã loại trừ CANCELLED qua EventResponseEnricher)
  const registeredCountMap = useMemo(() => {
    const map: Record<string, number> = {}
    events.forEach((evt) => {
      map[evt.id] = evt.registeredCount ?? 0
    })
    return map
  }, [events])

  const validEvents = useMemo(() => events, [events])
  const now = useTimeBoundary(
    nextTimeBoundary(
      events.flatMap((event) =>
        Object.values(adminEventTiming(event))
          .filter((value): value is number => value !== null)
          .map((value) => new Date(value).toISOString())
      )
    )
  )
  const eventStates = useMemo(
    () =>
      new Map(
        events.map((event) => [event.id, adminEventState(event, registeredCountMap[event.id], now)])
      ),
    [events, registeredCountMap, now]
  )

  const { data: filterOptions } = useQuery<EventFilterOptions>({
    queryKey: ['event-filter-options'],
    queryFn: () => eventFilterOptionsService.getFilterOptions(),
    staleTime: 5 * 60 * 1000,
  })

  const activeFilterChips = useMemo(
    () => buildActiveFanpageFilterChips(drawerFilterValues, filterOptions),
    [drawerFilterValues, filterOptions]
  )

  const activeFilterCount = useMemo(
    () => countActiveFanpageFilters(drawerFilterValues, filterOptions),
    [drawerFilterValues, filterOptions]
  )

  // Lọc sự kiện theo tab trạng thái, từ khóa không dấu, và bộ lọc quản trị
  const filteredEvents = useMemo(
    () =>
      filterAdminEvents(validEvents, {
        searchTerm,
        activeStatusTab,
        filters: drawerFilterValues,
        options: filterOptions,
        eventStates,
        registeredCountMap,
      }),
    [
      validEvents,
      searchTerm,
      activeStatusTab,
      drawerFilterValues,
      filterOptions,
      eventStates,
      registeredCountMap,
    ]
  )

  const sortedEvents = useMemo(() => {
    if (!dateSort) return filteredEvents
    const eventTime = (event: AdminEvent) => {
      for (const value of [event.dateHappen, event.dateStart]) {
        if (!value) continue
        const timestamp = Date.parse(
          /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T${event.timeStart || '00:00'}` : value
        )
        if (Number.isFinite(timestamp)) return timestamp
      }
      return null
    }
    return [...filteredEvents].sort((a, b) => {
      const left = eventTime(a)
      const right = eventTime(b)
      if (left == null) return right == null ? 0 : 1
      if (right == null) return -1
      return dateSort === 'desc' ? right - left : left - right
    })
  }, [filteredEvents, dateSort])

  const pagination = useClientPagination(sortedEvents, {
    defaultSize: 10,
    sizes: [10, 20, 50],
    loading: isLoading,
    url: paginationUrl,
    scope: JSON.stringify([searchTerm, activeStatusTab, dateSort, drawerFilterValues]),
    onNavigate: () => {
      tableRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
    },
  })

  const counts = useMemo(
    () => ({
      all: validEvents.length,
      open: [...eventStates.values()].filter((state) => state.tab === 'OPEN_REGISTRATION').length,
      ongoing: [...eventStates.values()].filter((state) => state.tab === 'ONGOING').length,
      completed: [...eventStates.values()].filter((state) => state.tab === 'COMPLETED').length,
      cancelled: [...eventStates.values()].filter((state) => state.tab === 'CANCELLED').length,
      draft: [...eventStates.values()].filter((state) => state.tab === 'DRAFT').length,
    }),
    [validEvents, eventStates]
  )

  const renderStatus = (event: AdminEvent) => {
    const state = eventStates.get(event.id)!
    return (
      <span className="inline-flex flex-col gap-1 text-xs">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap leading-5 font-medium text-foreground">
          <span className={cn('h-2 w-2 shrink-0 rounded-full', state.color)} />
          {state.label}
        </span>
        {state.detail && (
          <span className="pl-3.5 text-xs text-muted-foreground">{state.detail}</span>
        )}
      </span>
    )
  }

  const statusTabItems = [
    { id: 'ALL', label: 'Tất cả', shortLabel: 'Tất cả', count: counts.all },
    {
      id: 'OPEN_REGISTRATION',
      label: 'Đang mở đăng ký',
      shortLabel: 'Đang mở ĐK',
      count: counts.open,
    },
    { id: 'ONGOING', label: 'Đang diễn ra', shortLabel: 'Đang diễn ra', count: counts.ongoing },
    { id: 'COMPLETED', label: 'Đã kết thúc', shortLabel: 'Đã kết thúc', count: counts.completed },
    { id: 'CANCELLED', label: 'Đã hủy', shortLabel: 'Đã hủy', count: counts.cancelled },
    { id: 'DRAFT', label: 'Bản nháp', shortLabel: 'Bản nháp', count: counts.draft },
  ]
  const activeStatusItem =
    statusTabItems.find((tab) => tab.id === activeStatusTab) ?? statusTabItems[0]

  return (
    <div className="w-full space-y-4 sm:space-y-6 text-left animate-in fade-in duration-300">
      {/* 1. Breadcrumb (ẩn trên mobile như Student) + Tiêu đề + Nút chính */}
      <div className="space-y-1">
        <p className="hidden sm:flex text-xs font-medium text-muted-foreground items-center gap-1.5">
          <span>Quản trị fanpage</span>
          <span>/</span>
          <span className="text-primary font-semibold">Sự kiện</span>
        </p>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pt-1">
          <div>
            <h1 className="font-k2d font-bold text-xl sm:text-2xl text-foreground">
              Quản lý sự kiện
            </h1>
            <p className="hidden sm:block text-xs text-muted-foreground mt-0.5">
              Tạo, theo dõi số lượng đăng ký và cập nhật toàn bộ sự kiện của fanpage trong hệ thống.
            </p>
          </div>

          <button
            type="button"
            onClick={onCreateEventClick}
            className="w-full sm:w-auto justify-center px-4 h-10 sm:h-9 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors shadow-2xs shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tạo sự kiện mới</span>
          </button>
        </div>
      </div>

      {/* 2. Thanh Tab Folder (Desktop) / MobileFilterSheet (Mobile) + Khung nội dung */}
      <div className="flex flex-col mt-2">
        {!isMobile && (
          <div className="flex items-end gap-1 lg:gap-1.5 -mb-px relative z-10 overflow-x-auto no-scrollbar">
            {statusTabItems.map((tab) => {
              const isActive = activeStatusTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveStatusTab(tab.id)}
                  aria-pressed={isActive}
                  className={cn(
                    'px-2.5 py-2.5 text-xs lg:px-4 lg:text-sm transition-all duration-150 cursor-pointer whitespace-nowrap select-none flex items-center gap-1 lg:gap-1.5',
                    isActive
                      ? 'bg-white dark:bg-card text-foreground font-semibold rounded-t-xl border-t border-x border-[#E5E7EB] dark:border-border shadow-2xs pb-3'
                      : 'text-muted-foreground hover:text-foreground font-medium bg-transparent hover:bg-black/5 dark:hover:bg-white/5 rounded-t-lg'
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      'text-xs font-normal',
                      isActive ? 'text-foreground/80' : 'text-muted-foreground/70'
                    )}
                  >
                    ({tab.count})
                  </span>
                </button>
              )
            })}
          </div>
        )}

        {/* Khung chính Bảng Trắng trên Desktop, mở tràn đồng bộ Student trên Mobile */}
        <div
          className={cn(
            'bg-transparent md:bg-white md:dark:bg-card border-0 md:border md:border-[#E5E7EB] md:dark:border-border p-0 md:p-5 flex flex-col gap-3.5 md:gap-4 shadow-none md:shadow-2xs',
            activeStatusTab === 'ALL' ? 'md:rounded-b-2xl md:rounded-tr-2xl' : 'md:rounded-2xl'
          )}
        >
          {/* Header trong panel: Ô tìm kiếm + Trạng thái (mobile) + Bộ lọc */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 pb-3 border-b border-border/60">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
              {/* Ô tìm kiếm */}
              <div className="relative flex-1 sm:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  placeholder="Tìm theo tên sự kiện, địa điểm..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-8 h-10 sm:h-9 text-xs sm:text-sm bg-white dark:bg-card border border-[#E5E7EB] dark:border-border rounded-xl text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-colors"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {isMobile ? (
                <div className="grid grid-cols-2 items-center gap-2">
                  <MobileFilterSheet
                    title="Trạng thái sự kiện"
                    value={activeStatusTab}
                    displayValue={`${activeStatusItem.shortLabel} (${activeStatusItem.count})`}
                    options={statusTabItems.map((tab) => ({
                      value: tab.id,
                      label: `${tab.label} (${tab.count})`,
                    }))}
                    onChange={setActiveStatusTab}
                    accessibleLabel="Trạng thái sự kiện"
                  />
                  <button
                    type="button"
                    onClick={() => setIsFilterOpen(true)}
                    className={cn(
                      'flex items-center justify-center gap-2 px-3.5 h-11 text-xs font-medium rounded-lg border transition-colors cursor-pointer',
                      activeFilterCount > 0
                        ? 'border-brand-subtle-foreground/30 bg-brand-subtle text-brand-subtle-foreground'
                        : 'border-[#E5E7EB] dark:border-border text-foreground bg-white dark:bg-card hover:bg-muted/50'
                    )}
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    <span>Bộ lọc</span>
                    {activeFilterCount > 0 && (
                      <span className="h-4 w-4 rounded-full bg-brand-subtle text-brand-subtle-foreground text-[10px] font-bold flex items-center justify-center">
                        {activeFilterCount}
                      </span>
                    )}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsFilterOpen(true)}
                  className={cn(
                    'flex items-center gap-2 px-3.5 h-9 text-xs sm:text-sm font-medium rounded-xl border transition-colors shrink-0 cursor-pointer',
                    activeFilterCount > 0
                      ? 'border-brand-subtle-foreground/30 bg-brand-subtle text-brand-subtle-foreground'
                      : 'border-[#E5E7EB] dark:border-border text-foreground bg-white dark:bg-card hover:bg-muted/50'
                  )}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  <span>Bộ lọc</span>
                  {activeFilterCount > 0 && (
                    <span className="h-4 w-4 rounded-full bg-brand-subtle text-brand-subtle-foreground text-[10px] font-bold flex items-center justify-center">
                      {activeFilterCount}
                    </span>
                  )}
                </button>
              )}
            </div>

            {/* Dòng tóm tắt góc phải */}
            <div className="text-xs text-muted-foreground font-normal">
              {filteredEvents.length} sự kiện{' '}
              {activeStatusTab !== 'ALL' ? 'trong mục này' : 'tổng cộng'}
            </div>
          </div>

          {/* Thanh chip tiêu chí lọc đang áp dụng */}
          {activeFilterChips.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-muted/40 border border-border/70 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeFilterChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setDrawerFilterValues((prev) => chip.remove(prev))}
                    aria-label={`Xóa bộ lọc ${chip.label}`}
                    className="inline-flex items-center gap-1 rounded-full bg-brand-subtle px-2.5 py-1 text-[11px] font-medium text-brand-subtle-foreground hover:bg-brand-subtle/80 transition-colors cursor-pointer"
                  >
                    <span>{chip.label}</span>
                    <X className="h-3 w-3 shrink-0" />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setDrawerFilterValues({})}
                className="text-primary hover:underline font-semibold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Xóa tất cả</span>
              </button>
            </div>
          )}

          {/* 3. Desktop: bảng card bo tròn (trang cuộn chung) / Mobile: thẻ dọc gọn đồng bộ Student */}
          {!isMobile ? (
            <div
              ref={tableRef}
              role="region"
              aria-label="Danh sách sự kiện"
              tabIndex={0}
              className="scroll-mt-20 rounded-xl bg-[#F9FAFB] px-3 pb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 sm:px-4 sm:pb-4 dark:bg-background"
            >
              <div className="w-full">
                {/* Header cố định ngay dưới navbar (top-16), nền đặc để không lọt phần dòng phía dưới */}
                <div
                  className={cn(
                    'sticky top-16 z-20 grid items-center border-b border-border/70 bg-[#F9FAFB] px-4 py-2.5 text-xs font-normal text-muted-foreground sm:px-5 dark:bg-background',
                    desktopColumns
                  )}
                >
                  <div>Tên sự kiện</div>
                  <div>
                    <Tooltip
                      content={
                        dateSort === 'desc' ? 'Sắp xếp cũ nhất trước' : 'Sắp xếp mới nhất trước'
                      }
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="-ml-1.5 h-8 max-w-full gap-1 px-1.5 text-xs font-normal text-muted-foreground hover:text-foreground"
                        aria-label={`Thời gian & Địa điểm: ${dateSort === 'desc' ? 'mới nhất trước' : dateSort === 'asc' ? 'cũ nhất trước' : 'chưa sắp xếp'}`}
                        onClick={() =>
                          setDateSort((previous) => (previous === 'desc' ? 'asc' : 'desc'))
                        }
                      >
                        Thời gian &amp; Địa điểm
                        {dateSort === 'desc' ? (
                          <ArrowDown className="h-3.5 w-3.5" />
                        ) : dateSort === 'asc' ? (
                          <ArrowUp className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUpDown className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </Tooltip>
                  </div>
                  <div>Đã đăng ký</div>
                  {activeStatusTab !== 'COMPLETED' && <div className="text-left">Trạng thái</div>}
                  <div className="text-right">Thao tác</div>
                </div>

                {/* Danh sách các card sự kiện bo tròn cách nhau 8px (gap-2) */}
                <div
                  key={activeStatusTab}
                  className="flex flex-col gap-2 pt-2 animate-in fade-in-50 duration-150"
                >
                  {isLoading ? (
                    <div className="flex flex-col gap-2 animate-pulse">
                      {[1, 2, 3, 4].map((i) => (
                        <div
                          key={i}
                          className={cn(
                            'min-h-[88px] bg-white dark:bg-card border border-border/80 rounded-xl px-4 py-4 sm:px-5 grid items-center shadow-2xs',
                            desktopColumns
                          )}
                        >
                          <div className="flex items-center gap-3 pr-2">
                            <Skeleton className="h-10 w-10 rounded-xl shrink-0" />
                            <div className="space-y-1.5 flex-1 min-w-0">
                              <Skeleton className="h-4 w-3/4 rounded" />
                              <Skeleton className="h-3 w-1/2 rounded" />
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <Skeleton className="h-4 w-40 rounded" />
                            <Skeleton className="h-3.5 w-32 rounded" />
                          </div>
                          <div>
                            <Skeleton className="h-4 w-16 rounded" />
                          </div>
                          {activeStatusTab !== 'COMPLETED' && (
                            <div className="flex justify-start">
                              <Skeleton className="h-6 w-20 rounded-full" />
                            </div>
                          )}
                          <div className="flex justify-end">
                            <Skeleton className="h-8 w-8 rounded-lg" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : filteredEvents.length === 0 ? (
                    <div className="p-10 text-center text-xs text-muted-foreground bg-white dark:bg-card rounded-2xl border border-border/80">
                      Không tìm thấy sự kiện nào phù hợp với bộ lọc.
                    </div>
                  ) : (
                    pagination.items.map((evt) => {
                      const tab = eventStates.get(evt.id)?.tab ?? null
                      const actions = adminEventActions(tab)
                      const eventTime = formatEventTime(evt.dateStart, evt.timeStart, evt.timeEnd)
                      const displayName = cleanEventName(evt.name)

                      return (
                        <div
                          key={evt.id}
                          onClick={() => onEventClick?.(evt.id)}
                          className={cn(
                            'min-h-[88px] bg-white dark:bg-card border border-border/80 dark:border-border/60 rounded-xl shadow-2xs hover:shadow-xs hover:border-primary/40 transition-all px-4 py-4 sm:px-5 grid items-center group cursor-pointer relative',
                            desktopColumns
                          )}
                        >
                          {/* Tên tối đa một hàng; nhấn để xem chi tiết, tooltip giữ đầy đủ tên sự kiện. */}
                          <div className="min-w-0 pr-2">
                            <Tooltip content={displayName}>
                              <a
                                href={managementEventUrl(evt)}
                                onClick={(event) => openEventLink(event, evt.id)}
                                className="block truncate rounded-sm font-semibold text-foreground text-sm transition-colors leading-5 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                              >
                                {displayName}
                              </a>
                            </Tooltip>
                            {evt.eventTypeName && (
                              <div className="mt-1 truncate text-xs text-muted-foreground">
                                {evt.eventTypeName}
                              </div>
                            )}
                          </div>

                          {/* Cột 2: Ngày giờ (1 dòng) & Địa chỉ (tối đa 1 dòng) */}
                          <div className="min-w-0 space-y-1 text-xs pr-2">
                            <div className="flex items-center gap-1.5 leading-5 text-foreground font-medium">
                              <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              <span className="truncate">{eventTime}</span>
                            </div>
                            <div className="flex items-center gap-1.5 leading-5 text-muted-foreground">
                              <MapPin className="h-3.5 w-3.5 shrink-0" />
                              <Tooltip content={evt.location}>
                                <span className="min-w-0 flex-1 truncate">
                                  {evt.location}
                                </span>
                              </Tooltip>
                            </div>
                          </div>

                          {/* Tổng số đăng ký và cơ cấu Nam/Nữ */}
                          <div className="text-xs leading-5 pr-1">
                            <EventRegistrationTotals event={evt} />
                          </div>

                          {/* Cột 4: Trạng thái (ẨN khi đang ở tab "Đã kết thúc") */}
                          {activeStatusTab !== 'COMPLETED' && (
                            <div className="flex justify-start text-left">
                              {renderStatus(evt)}
                            </div>
                          )}

                          {/* Cột 5: Thao tác */}
                          <div
                            className="flex items-center justify-end gap-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {onEditClick && actions.canEdit && (
                              <Tooltip content={actions.editLabel}>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={actions.editLabel}
                                  onClick={() => onEditClick(evt)}
                                  className="w-8 h-8 rounded-full border border-border/80 flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/50 hover:bg-primary/5 transition-all cursor-pointer shadow-2xs shrink-0"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                              </Tooltip>
                            )}
                            {onEventClick && (
                              <Tooltip content="Xem chi tiết">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label="Xem chi tiết sự kiện"
                                  onClick={() => onEventClick(evt.id)}
                                  className="h-8 w-8 shrink-0 rounded-full border border-border/80 p-0 text-muted-foreground shadow-2xs group-hover:border-primary/50 group-hover:text-primary hover:bg-primary/5"
                                >
                                  <ChevronRight aria-hidden="true" className="h-4 w-4" />
                                </Button>
                              </Tooltip>
                            )}
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Mobile view (< 768px): Thẻ gọn ưu tiên Tên + Thời gian/Địa điểm + Đăng ký/Trạng thái */
            <div
              key={`mobile-${activeStatusTab}`}
              ref={tableRef}
              className="flex flex-col gap-2 animate-in fade-in-50 duration-150"
            >
              {isLoading ? (
                <div className="flex flex-col gap-2 animate-pulse">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-border/80 bg-white dark:bg-card p-3.5 space-y-2.5"
                    >
                      <Skeleton className="h-4 w-3/4 rounded" />
                      <Skeleton className="h-3.5 w-1/2 rounded" />
                      <Skeleton className="h-3.5 w-full rounded" />
                    </div>
                  ))}
                </div>
              ) : filteredEvents.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground bg-white dark:bg-card rounded-2xl border border-border/80">
                  Không tìm thấy sự kiện nào phù hợp với bộ lọc.
                </div>
              ) : (
                pagination.items.map((evt) => {
                  const realRegisteredCount = registeredCountMap[evt.id] ?? evt.registeredCount ?? 0
                  const isNearlyFull = evt.capacity > 0 && realRegisteredCount / evt.capacity >= 0.9
                  const tab = eventStates.get(evt.id)?.tab ?? null
                  const actions = adminEventActions(tab)
                  const eventTime = formatEventTime(evt.dateStart, evt.timeStart, evt.timeEnd)
                  const displayName = cleanEventName(evt.name)

                  return (
                    <article
                      key={evt.id}
                      className={cn(
                        'relative rounded-xl border border-border/80 bg-card shadow-2xs'
                      )}
                    >
                      <Button
                        variant="ghost"
                        onClick={() => onEventClick?.(evt.id)}
                        aria-label={`Xem sự kiện ${displayName}`}
                        className="h-auto w-full flex-col items-stretch justify-start gap-3 whitespace-normal rounded-xl p-3.5 text-left hover:bg-muted/30"
                      >
                        <span className="flex min-h-11 items-start pr-12">
                          <span className="line-clamp-2 break-words font-semibold text-foreground text-sm leading-snug">
                            {displayName}
                          </span>
                        </span>
                        <span className="flex items-start gap-1.5 text-sm text-foreground">
                          <Clock className="mt-0.5 h-4 w-4 text-primary shrink-0" />
                          <span>{eventTime}</span>
                        </span>
                        <span className="flex items-start gap-1.5 text-sm text-muted-foreground">
                          <MapPin className="mt-0.5 h-4 w-4 text-primary shrink-0" />
                          <span className="line-clamp-2 break-words">{evt.location}</span>
                        </span>
                        <span className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-2 text-xs">
                          <span
                            className={cn(
                              'font-medium tabular-nums',
                              isNearlyFull ? 'text-destructive font-semibold' : 'text-foreground'
                            )}
                          >
                            <EventRegistrationTotals event={evt} />
                          </span>
                          {renderStatus(evt)}
                        </span>
                      </Button>
                      {onEditClick && actions.canEdit && (
                        <Sheet>
                          <SheetTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="absolute right-2 top-2 h-11 w-11"
                              aria-label={`Tùy chọn sự kiện ${displayName}`}
                            >
                              <MoreHorizontal className="h-5 w-5" />
                            </Button>
                          </SheetTrigger>
                          <SheetContent
                            side="bottom"
                            aria-describedby={undefined}
                            overlayClassName="z-[60]"
                            className="z-[61] max-h-[85dvh] rounded-t-xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] [&>button:last-child]:h-11 [&>button:last-child]:w-11 [&>button:last-child]:flex [&>button:last-child]:items-center [&>button:last-child]:justify-center"
                          >
                            <SheetHeader className="pr-12 text-left">
                              <SheetTitle className="break-words">{displayName}</SheetTitle>
                            </SheetHeader>
                            <SheetClose asChild>
                              <Button
                                variant="ghost"
                                className="h-11 w-full justify-start gap-3"
                                onClick={() => onEditClick(evt)}
                              >
                                <Pencil className="h-4 w-4" /> {actions.editLabel}
                              </Button>
                            </SheetClose>
                          </SheetContent>
                        </Sheet>
                      )}
                    </article>
                  )
                })
              )}
            </div>
          )}

          <ListPagination
            label="Phân trang sự kiện"
            noun="sự kiện"
            page={pagination.page}
            size={pagination.size}
            total={pagination.total}
            sizes={[10, 20, 50]}
            disabled={isLoading}
            onPageChange={pagination.setPage}
            onSizeChange={pagination.setSize}
          />
        </div>
      </div>

      {/* Bộ lọc quản lý sự kiện Fanpage */}
      <FanpageEventFilterModal
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        initialValues={drawerFilterValues}
        onApply={(values) => setDrawerFilterValues(values)}
        options={filterOptions}
      />
    </div>
  )
}
