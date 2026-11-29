import {
  getAcademicYearDashboard,
  getSemesterDashboard,
  monthsBetween,
} from '../services/academicStatistics'
import { FanpageAbsencePanel } from './FanpageAbsencePanel'
import { MobileDisclosure } from './MobileDisclosure'
import { trainingPointsService } from '@/features/training-points'
import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { EChartsOption } from 'echarts'
import { Download, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EChartsReact } from '@/components/ui/EChartsReact'
import { toEChartsHsl } from '@/components/ui/echartsColors'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { MobileFilterSheet } from '@/shared/components/MobileFilterSheet'
import styles from './FanpageDashboardView.module.css'
import type { FanpageSummary } from '../types/fanpageAdmin.types'
import { type FanpageDashboardData } from '../services/fanpageStatisticsService'

interface FanpageDashboardViewProps {
  currentFanpage: FanpageSummary
  onCreateEventClick?: () => void
  onEventClick?: (eventId: string) => void
}
const number = (value: number) => value.toLocaleString('vi-VN')
const percent = (value: number) => `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`
const subscribeTheme = (notify: () => void) => {
  const observer = new MutationObserver(notify)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'style'],
  })
  return () => observer.disconnect()
}
function Panel({
  title,
  scope,
  children,
  className = '',
  delay = 0,
}: {
  title: string
  scope: string
  children: ReactNode
  className?: string
  delay?: number
}) {
  return (
    <section
      className={`flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-background p-4 sm:p-6 ${styles.enter} ${className}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-k2d text-lg font-semibold text-foreground">{title}</h2>
        <span className="text-xs text-muted-foreground">{scope}</span>
      </div>
      {children}
    </section>
  )
}
const Empty = () => (
  <p className="flex min-h-48 items-center justify-center text-sm text-muted-foreground">
    Chưa có dữ liệu.
  </p>
)

function exportReport(
  data: FanpageDashboardData,
  year: string,
  fanpageId: string,
  semesterId: string,
  semesterNumber?: number
) {
  const scope = `Năm học ${year} · ${semesterId === 'ALL' ? 'Tất cả học kỳ' : `Học kỳ ${semesterNumber}`}`
  const rows: (string | number)[][] = [
    ['Phạm vi', 'Chỉ số', 'Giá trị'],
    ['Toàn thời gian', 'Tổng sự kiện', data.overview.totalEvents],
    ['Toàn thời gian', 'Lượt đăng ký', data.overview.totalRegistrations],
    ['Toàn thời gian', 'Lượt điểm danh', data.overview.totalAttendees],
    ...(data.overview.totalFollowers === undefined
      ? []
      : [['Hiện tại', 'Người theo dõi', data.overview.totalFollowers]]),
    [],
    [`Tháng (${scope})`, 'Sự kiện', 'Đăng ký', 'Điểm danh'],
    ...data.monthlyTrends.map((item) => [
      item.month,
      item.eventsCount,
      item.registrationsCount,
      item.attendeesCount,
    ]),
    [],
    ['Loại sự kiện (toàn thời gian)', 'Số sự kiện'],
    ...data.eventDistribution.map((item) => [item.eventTypeName, item.eventCount]),
    [],
    ['Top sự kiện (toàn thời gian)', 'Đăng ký', 'Điểm danh', 'Tỷ lệ (%)'],
    ...data.topEvents.map((item) => [
      item.eventName,
      item.totalRegistrations,
      item.totalAttendees,
      item.attendanceRate,
    ]),
    [],
    [`Cơ cấu sinh viên (${scope})`, 'Nhóm', 'Sinh viên', 'Tỷ lệ (%)'],
    ...(['cohorts', 'schools', 'majors'] as const).flatMap((key, index) =>
      data.demographics[key].map((item) => [
        ['Khóa', 'Khoa / Trường', 'Ngành'][index],
        item.label,
        item.studentCount,
        item.percentage,
      ])
    ),
  ]
  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          const cell = String(value)
          const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell
          return `"${safe.replaceAll('"', '""')}"`
        })
        .join(',')
    )
    .join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `thong-ke-fanpage-${fanpageId}-${year}${semesterId !== 'ALL' ? `-hk-${semesterId}` : ''}.csv`
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function FanpageDashboardView({
  currentFanpage,
  onCreateEventClick,
  onEventClick,
}: FanpageDashboardViewProps) {
  const isMobile = useMediaQuery('(max-width: 767px)')
  const userName = useAuthStore((state) => state.user?.name?.trim())
  const [academicYearId, setAcademicYearId] = useState('')
  const [requestedSemesterId, setSemesterId] = useState('')
  const academicYearsQuery = useQuery({
    queryKey: ['academic-years'],
    queryFn: () => trainingPointsService.getAcademicYears(),
    retry: false,
  })
  const semestersQuery = useQuery({
    queryKey: ['semesters'],
    queryFn: () => trainingPointsService.getSemesters(),
    retry: false,
  })
  const academicYears = [...(academicYearsQuery.data ?? [])].sort((a, b) =>
    b.code.localeCompare(a.code)
  )
  const today = new Date().toISOString().slice(0, 10)
  const selectedAcademicYear =
    academicYears.find((item) => String(item.id) === academicYearId) ??
    academicYears.find((item) => item.isActive) ??
    academicYears.find(
      (item) => item.startDate && item.endDate && item.startDate <= today && item.endDate >= today
    ) ??
    academicYears[0]
  const availableSemesters = (semestersQuery.data ?? [])
    .filter((item) =>
      item.academicYearId != null
        ? item.academicYearId === selectedAcademicYear?.id
        : item.academicYear?.replace(/\s/g, '') === selectedAcademicYear?.code.replace(/\s/g, '')
    )
    .sort((a, b) => a.number - b.number)
  const allSemesters = requestedSemesterId === 'ALL'
  const selectedSemester = allSemesters
    ? undefined
    : (availableSemesters.find((item) => String(item.id) === requestedSemesterId) ??
      availableSemesters[0])
  const semesterId = allSemesters ? 'ALL' : selectedSemester ? String(selectedSemester.id) : ''
  const year = selectedAcademicYear?.code.replace(/\s*[-–]\s*/g, ' - ') ?? ''
  const periodStart = allSemesters
    ? (selectedAcademicYear?.startDate ??
      availableSemesters
        .map((item) => item.startDate)
        .filter((value): value is string => Boolean(value))
        .sort()[0])
    : selectedSemester?.startDate
  const periodEnd = allSemesters
    ? (selectedAcademicYear?.endDate ??
      availableSemesters
        .map((item) => item.endDate)
        .filter((value): value is string => Boolean(value))
        .sort()
        .at(-1))
    : selectedSemester?.endDate
  const semesterMonths = useMemo(
    () => monthsBetween(periodStart, periodEnd),
    [periodStart, periodEnd]
  )
  const periodLabel = `Năm học ${year} · ${allSemesters ? 'Tất cả học kỳ' : `Học kỳ ${selectedSemester?.number ?? ''}`}`
  const [group, setGroup] = useState<'cohorts' | 'schools' | 'majors'>('cohorts')
  const dark = useSyncExternalStore(
    subscribeTheme,
    () => document.documentElement.classList.contains('dark'),
    () => false
  )
  const colors = useMemo(() => {
    const css = getComputedStyle(document.documentElement)
    const token = (name: string, fallback: string) =>
      toEChartsHsl(css.getPropertyValue(name), fallback)
    return {
      primary: token('--primary', '#1B4B8A'),
      text: token('--foreground', '#0B1626'),
      muted: token('--muted-foreground', '#5B6675'),
      border: token('--border', '#E5E7EB'),
      background: token('--background', '#FFFFFF'),
      secondary: dark ? '#93C5FD' : '#60A5FA',
    }
  }, [dark])
  const query = useQuery({
    queryKey: [
      'fanpage-statistics-dashboard',
      currentFanpage.id,
      selectedAcademicYear?.id,
      semesterId,
      periodStart,
      periodEnd,
      availableSemesters.map((item) => `${item.id}:${item.startDate}:${item.endDate}`).join(','),
    ],
    queryFn: () =>
      allSemesters
        ? getAcademicYearDashboard(currentFanpage.id, availableSemesters, semesterMonths)
        : getSemesterDashboard(currentFanpage.id, semesterId, semesterMonths),
    enabled: Boolean(currentFanpage.id && semesterId && semesterMonths.length),
    staleTime: 60_000,
    retry: false,
  })
  const data = query.data
  const months = data?.monthlyTrends ?? []
  const trendsOption = useMemo<EChartsOption>(
    () => ({
      animation: true,
      animationDuration: 1000,
      animationEasing: 'cubicOut',
      animationDelay: (index) => 220 + index * 40,
      animationDurationUpdate: 500,
      textStyle: { fontFamily: 'Readex Pro, sans-serif', color: colors.text },
      color: [colors.primary, colors.secondary],
      aria: { enabled: true },
      tooltip: {
        trigger: 'axis',
        renderMode: 'richText',
        confine: true,
        position: (point, _params, _dom, _rect, size) => {
          const [width, height] = size.contentSize
          const x = point[0] > size.viewSize[0] / 2 ? point[0] - width - 48 : point[0] + 48
          return [
            Math.max(8, Math.min(x, size.viewSize[0] - width - 8)),
            Math.max(8, point[1] - height - 12),
          ]
        },
        backgroundColor: colors.background,
        borderColor: colors.border,
        textStyle: { color: colors.text, fontFamily: 'Readex Pro' },
      },
      legend: {
        selectedMode: false,
        bottom: 0,
        textStyle: { color: colors.muted, fontFamily: 'Readex Pro', fontSize: 12 },
      },
      grid: { left: 8, right: 12, top: 16, bottom: 48, containLabel: true },
      xAxis: {
        type: 'category',
        data: months.map((item) => `Th.${Number(item.month.slice(-2))}/${item.month.slice(0, 4)}`),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: colors.border } },
        axisLabel: { color: colors.muted, fontSize: 12, hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: colors.muted },
        splitLine: { lineStyle: { color: colors.border, type: 'dashed' } },
      },
      series: [
        {
          name: 'Đăng ký',
          type: 'bar',
          legendHoverLink: false,
          emphasis: { focus: 'none', itemStyle: { opacity: 1 } },
          blur: { itemStyle: { opacity: 1 } },
          barMaxWidth: 24,
          itemStyle: { borderRadius: [4, 4, 0, 0] },
          data: months.map((item) => item.registrationsCount),
        },
        {
          name: 'Điểm danh',
          type: 'bar',
          legendHoverLink: false,
          emphasis: { focus: 'none', itemStyle: { opacity: 1 } },
          blur: { itemStyle: { opacity: 1 } },
          barMaxWidth: 24,
          itemStyle: { borderRadius: [4, 4, 0, 0] },
          data: months.map((item) => item.attendeesCount),
        },
      ],
    }),
    [colors, months]
  )
  const distributionColors = useMemo(
    () => [colors.primary, colors.secondary, '#22C55E', '#F59E0B', '#A78BFA', '#14B8A6'],
    [colors]
  )
  const distributionOption = useMemo<EChartsOption>(
    () => ({
      animation: true,
      animationDuration: 1200,
      animationEasing: 'cubicOut',
      animationDelay: 280,
      animationDurationUpdate: 500,
      color: distributionColors,
      textStyle: { fontFamily: 'Readex Pro, sans-serif', color: colors.text },
      aria: { enabled: true },
      tooltip: {
        trigger: 'item',
        renderMode: 'richText',
        confine: true,
        formatter: '{b}\n{c} sự kiện ({d}%)',
        backgroundColor: colors.background,
        borderColor: colors.border,
        textStyle: { color: colors.text, fontFamily: 'Readex Pro' },
      },
      series: [
        {
          name: 'Loại sự kiện',
          type: 'pie',
          animationType: 'expansion',
          radius: ['48%', '72%'],
          center: ['50%', '50%'],
          selectedMode: false,
          percentPrecision: 1,
          label: { show: false },
          labelLine: { show: false },
          itemStyle: { borderColor: colors.background, borderWidth: 2, borderRadius: 4 },
          emphasis: { scale: false, focus: 'none' },
          data: (data?.eventDistribution || []).map((item) => ({
            name: item.eventTypeName,
            value: item.eventCount,
          })),
        },
      ],
    }),
    [colors, distributionColors, data?.eventDistribution]
  )
  const demographics = data?.demographics[group] ?? []
  const demographicOption = useMemo<EChartsOption>(
    () => ({
      animation: true,
      animationDuration: 900,
      animationEasing: 'cubicOut',
      animationDelay: (index) => 220 + Math.min(index, 12) * 45,
      animationDurationUpdate: 500,
      textStyle: { fontFamily: 'Readex Pro, sans-serif' },
      aria: { enabled: true },
      tooltip: {
        trigger: 'axis',
        renderMode: 'richText',
        backgroundColor: colors.background,
        borderColor: colors.border,
        textStyle: { color: colors.text, fontFamily: 'Readex Pro' },
      },
      grid: { left: 0, right: 48, top: 8, bottom: 24, containLabel: true },
      xAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: colors.muted },
        splitLine: { lineStyle: { color: colors.border, type: 'dashed' } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: demographics.map((item) => item.label),
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: {
          color: colors.muted,
          width: isMobile ? 96 : 160,
          overflow: 'truncate',
          fontSize: 12,
        },
      },
      series: [
        {
          name: 'Sinh viên đăng ký',
          type: 'bar',
          barMaxWidth: 20,
          data: demographics.map((item) => item.studentCount),
          itemStyle: { color: colors.primary, borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: 'right', color: colors.text },
        },
      ],
    }),
    [colors, demographics, isMobile]
  )

  return (
    <div className="flex w-full min-w-0 flex-col gap-6 text-left font-sans">
      <header
        className={`flex flex-col justify-between gap-4 xl:flex-row xl:items-center ${styles.enter}`}
      >
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-sm font-medium text-primary">
            {userName ? `Xin chào, ${userName}!` : 'Xin chào!'}
          </p>
          <h1 className="font-k2d text-2xl font-bold text-foreground md:text-3xl">
            Thống kê fanpage
          </h1>
          <p className="truncate text-sm text-muted-foreground">{currentFanpage.name}</p>
        </div>
        {isMobile ? (
          <div className="flex flex-col gap-2 w-full">
            <p className="text-sm font-medium text-muted-foreground">Kỳ phân tích</p>
            <div className="grid grid-cols-2 gap-2">
              <MobileFilterSheet
                title="Chọn năm học"
                accessibleLabel="Năm học phân tích"
                value={String(selectedAcademicYear?.id ?? '')}
                displayValue={selectedAcademicYear?.code.replace(/\s*[-–]\s*/g, ' - ') || 'Năm học'}
                options={academicYears.map((item) => ({
                  value: String(item.id),
                  label: item.code.replace(/\s*[-–]\s*/g, ' - '),
                }))}
                onChange={(value) => {
                  setAcademicYearId(value)
                  setSemesterId('')
                }}
              />
              <MobileFilterSheet
                title="Chọn học kỳ"
                accessibleLabel="Học kỳ phân tích"
                value={semesterId}
                displayValue={
                  semesterId === 'ALL'
                    ? 'Tất cả học kỳ'
                    : selectedSemester
                      ? `Học kỳ ${selectedSemester.number}`
                      : 'Học kỳ'
                }
                options={[
                  { value: 'ALL', label: 'Tất cả học kỳ' },
                  ...availableSemesters.map((item) => ({
                    value: String(item.id),
                    label: `Học kỳ ${item.number}`,
                  })),
                ]}
                onChange={setSemesterId}
              />
            </div>
            <div className={onCreateEventClick ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1'}>
              <Button
                variant="outline"
                onClick={() =>
                  data &&
                  exportReport(data, year, currentFanpage.id, semesterId, selectedSemester?.number)
                }
                disabled={!data || query.isError || query.isFetching}
                className="gap-2 h-10 w-full"
              >
                <Download className="h-4 w-4" />
                Tải CSV
              </Button>
              {onCreateEventClick && (
                <Button
                  onClick={onCreateEventClick}
                  className="gap-2 h-10 w-full bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  <Plus className="h-4 w-4" />
                  Tạo sự kiện
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={String(selectedAcademicYear?.id ?? '')}
              onValueChange={(value) => {
                setAcademicYearId(value)
                setSemesterId('')
              }}
            >
              <SelectTrigger aria-label="Năm học phân tích" className="h-10 w-36 min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {academicYears.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>
                    {item.code.replace(/\s*[-–]\s*/g, ' - ')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={semesterId} onValueChange={setSemesterId}>
              <SelectTrigger aria-label="Học kỳ phân tích" className="h-10 w-40 min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả học kỳ</SelectItem>
                {availableSemesters.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>
                    Học kỳ {item.number}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              onClick={() =>
                data &&
                exportReport(data, year, currentFanpage.id, semesterId, selectedSemester?.number)
              }
              disabled={!data || query.isError || query.isFetching}
              className="gap-2"
            >
              <Download className="h-4 w-4" />
              Tải CSV
            </Button>
            {onCreateEventClick && (
              <Button
                onClick={onCreateEventClick}
                className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="h-4 w-4" />
                Tạo sự kiện
              </Button>
            )}
          </div>
        )}
      </header>

      {academicYearsQuery.isError || semestersQuery.isError ? (
        <div role="alert" className="flex items-center gap-3">
          <p>Không tải được năm học và học kỳ.</p>
          <Button
            variant="outline"
            onClick={() => {
              void academicYearsQuery.refetch()
              void semestersQuery.refetch()
            }}
          >
            Thử lại
          </Button>
        </div>
      ) : !academicYearsQuery.isPending && !semestersQuery.isPending && !semesterMonths.length ? (
        <p role="status">Chưa có học kỳ với ngày bắt đầu/kết thúc hợp lệ để thống kê.</p>
      ) : query.isPending ? (
        <div role="status" aria-label="Đang tải thống kê" className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-32 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-80 rounded-xl" />
        </div>
      ) : query.isError || !data ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-xl border border-border bg-card p-6"
        >
          <p className="text-sm text-muted-foreground">Không tải được thống kê fanpage.</p>
          <Button
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            Thử lại
          </Button>
        </div>
      ) : (
        <>
          <h2 className="font-k2d text-lg font-semibold text-foreground">
            Tổng quan toàn thời gian
          </h2>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4 xl:gap-6">
            {[
              {
                title: 'Tổng sự kiện',
                value: number(data.overview.totalEvents),
                scope: 'Toàn thời gian',
              },
              {
                title: 'Lượt đăng ký',
                value: number(data.overview.totalRegistrations),
                scope: 'Toàn thời gian',
              },
              {
                title: 'Tỷ lệ điểm danh',
                value:
                  data.overview.totalRegistrations > 0
                    ? percent(
                        (data.overview.totalAttendees / data.overview.totalRegistrations) * 100
                      )
                    : '—',
                scope: `${number(data.overview.totalAttendees)} lượt điểm danh · Toàn thời gian`,
              },
              {
                title: 'Người theo dõi',
                value:
                  data.overview.totalFollowers === undefined
                    ? '—'
                    : number(data.overview.totalFollowers),
                scope: 'Hiện tại',
              },
            ].map((item, index) => (
              <div
                key={item.title}
                className={`flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-5 ${styles.enter}`}
                style={{ animationDelay: `${index * 60}ms` }}
              >
                <p className="text-sm text-muted-foreground">{item.title}</p>
                <p className="font-k2d text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
                  {item.value}
                </p>
                <p className="text-xs text-muted-foreground">{item.scope}</p>
              </div>
            ))}
          </div>
          <h2 className="font-k2d text-lg font-semibold text-foreground">Chi tiết hoạt động</h2>
          <Panel title="Đăng ký và điểm danh" scope={periodLabel} delay={180}>
            <p className="text-sm text-muted-foreground">Theo tháng diễn ra sự kiện</p>
            {months.some((item) => item.eventsCount > 0) ? (
              <EChartsReact
                animateOnView
                option={trendsOption}
                style={{ height: 300, width: '100%' }}
              />
            ) : (
              <Empty />
            )}
          </Panel>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <Panel title="Loại sự kiện" scope="Toàn thời gian" delay={240}>
              {data.eventDistribution.some((item) => item.eventCount > 0) ? (
                <figure className="m-0 flex min-w-0 flex-col gap-3">
                  <EChartsReact
                    option={distributionOption}
                    animateOnView
                    style={{ height: 240, width: '100%' }}
                  />
                  <figcaption>
                    <ul className="flex flex-col gap-3">
                      {data.eventDistribution.map((item, index) => (
                        <li
                          key={item.eventTypeName}
                          className="flex items-start justify-between gap-3 text-sm"
                        >
                          <span className="flex min-w-0 items-start gap-2">
                            <span
                              className="mt-1 h-3 w-3 shrink-0 rounded-sm"
                              style={{
                                backgroundColor:
                                  distributionColors[index % distributionColors.length],
                              }}
                              aria-hidden="true"
                            />
                            <span className="break-words text-foreground">
                              {item.eventTypeName}
                            </span>
                          </span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">
                            {number(item.eventCount)} · {percent(item.percentage)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </figcaption>
                </figure>
              ) : (
                <Empty />
              )}
            </Panel>
            <Panel
              title="Sự kiện có nhiều lượt điểm danh"
              scope="Toàn thời gian"
              className="xl:col-span-2"
              delay={300}
            >
              {data.topEvents.length ? (
                isMobile ? (
                  <div className="space-y-2.5">
                    {data.topEvents.map((item) => (
                      <div
                        key={item.eventId}
                        className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-2"
                      >
                        <div className="flex flex-col items-start gap-0.5">
                          {onEventClick ? (
                            <Button
                              variant="ghost"
                              onClick={() => onEventClick(String(item.eventId))}
                              className="h-auto justify-start whitespace-normal p-0 text-left text-sm font-medium text-foreground hover:bg-transparent hover:text-primary"
                            >
                              {item.eventName}
                            </Button>
                          ) : (
                            <span className="text-sm font-medium text-foreground">
                              {item.eventName}
                            </span>
                          )}
                          {item.eventDate && !Number.isNaN(Date.parse(item.eventDate)) && (
                            <span className="text-xs text-muted-foreground">
                              {new Date(item.eventDate).toLocaleDateString('vi-VN')}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/50 text-xs">
                          <div>
                            <p className="text-[11px] text-muted-foreground">Đăng ký</p>
                            <p className="font-semibold tabular-nums">
                              {number(item.totalRegistrations)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-muted-foreground">Điểm danh</p>
                            <p className="font-semibold tabular-nums">
                              {number(item.totalAttendees)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[11px] text-muted-foreground">Tỷ lệ</p>
                            <p className="font-semibold tabular-nums">
                              {item.totalRegistrations ? percent(item.attendanceRate) : '—'}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-border text-xs text-muted-foreground">
                          <th className="pb-3 pr-4 font-medium">Sự kiện</th>
                          <th className="px-3 pb-3 text-right font-medium">Đăng ký</th>
                          <th className="px-3 pb-3 text-right font-medium">Điểm danh</th>
                          <th className="pb-3 pl-3 text-right font-medium">Tỷ lệ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {data.topEvents.map((item) => (
                          <tr key={item.eventId}>
                            <td className="min-w-40 py-3 pr-4">
                              <div className="flex flex-col items-start gap-1">
                                {onEventClick ? (
                                  <Button
                                    variant="ghost"
                                    onClick={() => onEventClick(String(item.eventId))}
                                    className="h-auto justify-start whitespace-normal p-0 text-left font-medium text-foreground hover:bg-transparent hover:text-primary"
                                  >
                                    {item.eventName}
                                  </Button>
                                ) : (
                                  <span>{item.eventName}</span>
                                )}
                                {item.eventDate && !Number.isNaN(Date.parse(item.eventDate)) && (
                                  <span className="text-xs text-muted-foreground">
                                    {new Date(item.eventDate).toLocaleDateString('vi-VN')}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-right tabular-nums">
                              {number(item.totalRegistrations)}
                            </td>
                            <td className="px-3 py-3 text-right tabular-nums">
                              {number(item.totalAttendees)}
                            </td>
                            <td className="py-3 pl-3 text-right tabular-nums">
                              {item.totalRegistrations ? percent(item.attendanceRate) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : (
                <Empty />
              )}
            </Panel>
          </div>
          <MobileDisclosure title="Phân tích cơ cấu sinh viên">
            <Panel
              title="Cơ cấu sinh viên đăng ký"
              scope={
                allSemesters
                  ? periodLabel
                  : `${periodLabel} · Không trùng sinh viên trong từng nhóm`
              }
              delay={360}
            >
              {!allSemesters && (
                <div role="group" aria-label="Phân nhóm sinh viên" className="flex flex-wrap gap-2">
                  {(
                    [
                      ['cohorts', 'Khóa'],
                      ['schools', 'Khoa / Trường'],
                      ['majors', 'Ngành'],
                    ] as const
                  ).map(([key, label]) => (
                    <Button
                      key={key}
                      size="sm"
                      variant={group === key ? 'secondary' : 'ghost'}
                      aria-pressed={group === key}
                      onClick={() => setGroup(key)}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              )}
              {allSemesters ? (
                <p className="text-sm text-muted-foreground">
                  Chọn một học kỳ để xem cơ cấu sinh viên không trùng lặp.
                </p>
              ) : demographics.length ? (
                <div className="max-h-[480px] overflow-y-auto">
                  <EChartsReact
                    option={demographicOption}
                    animateOnView
                    style={{ height: Math.max(220, demographics.length * 40 + 48), width: '100%' }}
                  />
                </div>
              ) : (
                <Empty />
              )}
            </Panel>
          </MobileDisclosure>
          <MobileDisclosure title="Theo dõi sinh viên vắng">
            <FanpageAbsencePanel
              key={`${currentFanpage.id}-${year}-${semesterId}`}
              fanpageId={currentFanpage.id}
              fanpageName={currentFanpage.name}
              year={Number(semesterMonths[0]?.slice(0, 4))}
              semesterId={allSemesters ? undefined : semesterId}
              academicSemesters={allSemesters ? availableSemesters : undefined}
              periodMonths={semesterMonths}
              periodLabel={periodLabel}
            />
          </MobileDisclosure>
        </>
      )}
    </div>
  )
}
