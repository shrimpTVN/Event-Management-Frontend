import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Award,
  BarChart3,
  Check,
  ChevronRight,
  LogIn,
  RefreshCw,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/features/auth'
import { historyService, type RegisteredEventItem } from '@/features/registration-history'
import {
  trainingPointsService,
  type StudentSemesterPointGroupedTree,
} from '@/features/training-points'
import { sv5tService, type StudentCriteriaProgressResponse } from '@/features/sv5t'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip } from '@/components/ui/tooltip'
import { EventCalendarWidget } from './EventCalendarWidget'
import { DrlScoreGauge } from './DrlScoreGauge'

interface CriteriaItem {
  id: string
  name: string
  current: number
  max: number
  completionPercentage?: number
  isCompleted?: boolean
}

function getClassificationTextClass(classification: string): string {
  const normalized = classification
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

  if (normalized.includes('xuat sac')) return 'text-emerald-600 dark:text-emerald-400'
  if (normalized === 'tot' || normalized.includes('tot')) return 'text-[#1F5CA9] dark:text-sky-400'
  if (normalized.includes('kha')) return 'text-sky-600 dark:text-sky-400'
  if (normalized.includes('trung binh')) return 'text-amber-600 dark:text-amber-400'
  if (normalized.includes('yeu') || normalized.includes('kem')) {
    return 'text-rose-600 dark:text-rose-400'
  }
  return 'text-foreground'
}

const ROMAN_SECTIONS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

function formatShortDrlSectionLabel(name: string, index: number): string {
  const match = name.trim().match(/^(?:Mục\s+)?([IVXLCDM]+)(?:[\s.:\-·]|$)/i)
  if (match) {
    return `Mục ${match[1].toUpperCase()}`
  }
  return `Mục ${ROMAN_SECTIONS[index] ?? index + 1}`
}

export const StudentRightSidebar: React.FC = () => {
  const { isAuthenticated, user } = useAuthStore()
  const userKey = user?.id ?? user?.email ?? 'current'
  const [activeTab, setActiveTab] = useState<'drl' | 'sv5t'>('drl')

  // 1. Fetch active semester & academic years
  const {
    data: semestersList,
    isLoading: isSemestersLoading,
    refetch: refetchSemesters,
  } = useQuery<any[]>({
    queryKey: ['semesters'],
    queryFn: () => trainingPointsService.getSemesters(),
    enabled: isAuthenticated,
  })

  const { data: academicYears = [] } = useQuery<any[]>({
    queryKey: ['academic-years'],
    queryFn: () => trainingPointsService.getAcademicYears(),
    enabled: isAuthenticated,
  })

  const activeSemester = useMemo(() => {
    if (!semestersList || !Array.isArray(semestersList) || semestersList.length === 0) return null
    return (
      semestersList.find((s: any) => s.status === 'ONGOING' || s.status === 'ACTIVE') ||
      semestersList[0]
    )
  }, [semestersList])

  const activeSemesterId = activeSemester?.id

  const activeAcademicYear = useMemo(() => {
    if (!Array.isArray(academicYears) || academicYears.length === 0) return null
    return (
      academicYears.find((y: any) => y.id === activeSemester?.academicYearId) ||
      academicYears.find((y: any) => y.isActive) ||
      academicYears[academicYears.length - 1] ||
      academicYears[0]
    )
  }, [academicYears, activeSemester])

  // 2. Fetch training semester points dynamically based on active semester using grouped tree API
  const {
    data: semesterPointsTree,
    isLoading: isSemesterPointsLoading,
    isError: treeError,
    refetch: refetchTree,
  } = useQuery<StudentSemesterPointGroupedTree[]>({
    queryKey: ['student-semester-points-tree', userKey, activeSemesterId],
    queryFn: () => trainingPointsService.getSemesterPointGroupedTree(activeSemesterId!),
    enabled: Boolean(activeSemesterId) && isAuthenticated,
  })

  // 3. Fetch registered events to render calendar dots strictly for events the student has actually registered for
  const { data: registeredEvents = [] } = useQuery<RegisteredEventItem[]>({
    queryKey: ['registrations', 'history', userKey],
    queryFn: () => historyService.getMyHistory(),
    enabled: isAuthenticated,
  })

  const currentSemesterLabel = useMemo(() => {
    if (!semestersList || !Array.isArray(semestersList) || semestersList.length === 0) {
      return 'HK1 NH 2026 - 2027'
    }
    const active = activeSemester
    if (!active) return 'HK1 NH 2026 - 2027'
    const semNum = active.number === 3 ? 'Hè' : active.number || 1
    const yearObj = academicYears.find((y: any) => y.id === active.academicYearId)
    const rawYear = yearObj?.code || active.academicYear || '2026-2027'
    const formattedYear = rawYear.replace('-', ' - ')
    return `HK${semNum} NH ${formattedYear}`
  }, [semestersList, activeSemester, academicYears])

  const {
    data: summary,
    isLoading: summaryLoading,
    isError: summaryError,
    refetch: refetchSummary,
  } = useQuery({
    queryKey: ['student-semester-point-summary', userKey, activeSemesterId],
    queryFn: () => trainingPointsService.getSemesterPointSummary(activeSemesterId!),
    enabled: Boolean(activeSemesterId) && isAuthenticated,
  })

  // 4. Lazy fetch SV5T criteria progress only when the SV5T tab is selected
  const {
    data: sv5tProgress,
    isLoading: isSv5tLoading,
    isError: sv5tError,
    refetch: refetchSv5t,
  } = useQuery<StudentCriteriaProgressResponse>({
    queryKey: ['student-criteria-progress', userKey, activeAcademicYear?.id, 'UNIVERSITY'],
    queryFn: () => sv5tService.getStudentCriteriaProgress(activeAcademicYear!.id, 'UNIVERSITY'),
    enabled: Boolean(activeAcademicYear?.id) && isAuthenticated && activeTab === 'sv5t',
  })

  const criteriaList: CriteriaItem[] = (semesterPointsTree ?? []).map((root) => ({
    id: String(root.id),
    name: root.name,
    current: Math.min(root.maximum, root.totalPoint),
    max: root.maximum,
    isCompleted: root.isAtMaximum,
    completionPercentage: root.completionPercentage,
  }))
  const currentScore = summary ? Math.min(summary.maximum, summary.totalPoint) : 0
  const classification = summary?.classificationLabel ?? 'Chưa có dữ liệu'
  const pointsNeeded = summary?.pointsNeeded ?? 0
  const maxScore = summary?.maximum ?? 100

  const isPointsLoading =
    isAuthenticated && (isSemestersLoading || isSemesterPointsLoading || summaryLoading)

  const handleRetryDrl = () => {
    void refetchSemesters()
    if (activeSemesterId) {
      void refetchTree()
      void refetchSummary()
    }
  }

  const sv5tAcademicYearLabel = useMemo(() => {
    const raw = sv5tProgress?.academicYear || activeAcademicYear?.code || '2026-2027'
    return `NH ${raw.replace('-', ' - ')}`
  }, [sv5tProgress, activeAcademicYear])

  return (
    <aside className="w-full flex flex-col gap-4 text-sm">
      {/* 1. Progress Card: Điểm rèn luyện & Sinh viên 5 tốt */}
      <div className="rounded-2xl border border-[#E2E8F0] dark:border-border/60 bg-white dark:bg-card shadow-xs p-4 flex flex-col gap-3 font-sans">
        {!isAuthenticated ? (
          <div className="flex flex-col items-center text-center gap-2.5 py-2">
            <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-xs font-semibold text-foreground">Theo dõi ĐRL & SV5T</h3>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Đăng nhập để xem tiến độ điểm rèn luyện, tiêu chí Sinh viên 5 tốt và lịch sự kiện đã
                đăng ký.
              </p>
            </div>
            <Link
              to="/login"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground py-2 px-3 text-xs font-semibold hover:bg-primary/90 transition-colors"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Đăng nhập ngay</span>
            </Link>
          </div>
        ) : (
          <>
            {/* Compact Tab Switcher */}
            <div
              role="tablist"
              aria-label="Tiến độ rèn luyện"
              className="grid grid-cols-2 gap-1 rounded-xl bg-muted/70 dark:bg-muted/50 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'drl'}
                aria-label="Điểm rèn luyện"
                onClick={() => setActiveTab('drl')}
                className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'drl'
                    ? 'bg-white dark:bg-card text-primary shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Điểm RL
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'sv5t'}
                aria-label="Sinh viên 5 tốt"
                onClick={() => setActiveTab('sv5t')}
                className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'sv5t'
                    ? 'bg-white dark:bg-card text-primary shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                SV 5 Tốt
              </button>
            </div>

            {activeTab === 'drl' ? (
              isPointsLoading ? (
                <div className="flex flex-col gap-3 animate-pulse">
                  <div className="flex justify-center">
                    <Skeleton className="h-4 w-32 rounded" />
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <Skeleton className="h-24 w-24 rounded-full shrink-0" />
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <Skeleton className="h-3.5 w-16 rounded" />
                      <Skeleton className="h-6 w-20 rounded" />
                    </div>
                  </div>
                  <div className="flex flex-col gap-2.5 pt-1">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="space-y-1.5">
                        <div className="flex justify-between items-center">
                          <Skeleton className="h-3 w-28 rounded" />
                          <Skeleton className="h-3 w-10 rounded" />
                        </div>
                        <Skeleton className="h-1.5 w-full rounded" />
                      </div>
                    ))}
                  </div>
                </div>
              ) : summaryError || treeError ? (
                <div role="alert" className="flex flex-col items-center gap-2 py-3 text-center">
                  <p className="text-xs text-muted-foreground">Không tải được điểm rèn luyện.</p>
                  <button
                    type="button"
                    onClick={handleRetryDrl}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Thử lại</span>
                  </button>
                </div>
              ) : !summary || !activeSemesterId ? (
                <p className="text-xs text-muted-foreground text-center py-2">
                  Chưa có dữ liệu điểm rèn luyện.
                </p>
              ) : (
                <>
                  <div className="flex items-center justify-center gap-1.5 text-[#111827] dark:text-foreground font-semibold text-xs tracking-wide text-center">
                    <BarChart3 className="h-4 w-4 text-primary shrink-0" />
                    <span>{currentSemesterLabel}</span>
                  </div>

                  {/* Circular Gauge + Classification */}
                  <div className="flex items-center justify-between gap-3 pt-0.5">
                    <DrlScoreGauge
                      score={currentScore}
                      maxScore={maxScore}
                      classification={classification}
                      size={104}
                    />

                    <div className="flex-1 flex flex-col items-center justify-center text-center min-w-0">
                      <span className="text-xs font-normal text-muted-foreground">Xếp loại:</span>
                      <span
                        className={`font-k2d font-bold text-lg tracking-tight ${getClassificationTextClass(
                          classification
                        )}`}
                      >
                        {classification}
                      </span>
                    </div>
                  </div>

                  {pointsNeeded > 0 ? (
                    <p className="text-[11px] text-muted-foreground text-center font-medium">
                      Cần thêm{' '}
                      <span className="font-semibold text-[#285FA4] dark:text-sky-400">
                        {pointsNeeded} điểm
                      </span>{' '}
                      để nâng hạng tiếp theo
                    </p>
                  ) : (
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 text-center font-medium">
                      Đã đạt mức xếp loại tối đa!
                    </p>
                  )}

                  {/* Breakdown by criteria */}
                  <div className="flex flex-col gap-1 pt-0.5">
                    {criteriaList.map((item, idx) => {
                      const pct = Math.min(100, Math.max(0, item.completionPercentage ?? 0))
                      const isLast = idx === criteriaList.length - 1
                      const dividerClass = !isLast
                        ? 'border-b border-[#E5E7EB]/80 dark:border-border/60'
                        : ''

                      const rowInner = (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[11px] text-foreground truncate min-w-0 flex-1">
                              {formatShortDrlSectionLabel(item.name, idx)}
                            </span>
                            <span className="flex items-center gap-1 font-semibold text-[11px] text-foreground shrink-0">
                              {item.current}/{item.max}
                              {item.isCompleted ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 stroke-[2.75]" />
                              ) : (
                                <ChevronRight className="h-3 w-3 text-muted-foreground group-hover:text-primary transition-colors" />
                              )}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#E5E7EB] dark:bg-muted overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                item.isCompleted
                                  ? 'bg-emerald-600 dark:bg-emerald-500'
                                  : 'bg-[#008CCC] dark:bg-sky-500'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </>
                      )

                      if (!item.isCompleted) {
                        return (
                          <Tooltip key={item.id} content={item.name} delayMs={600} hideDelayMs={80}>
                            <Link
                              to={`/events?pointCategoryId=${item.id}&status=OPEN_REGISTRATION`}
                              className={`group flex flex-col gap-1 rounded-lg px-1.5 py-1.5 -mx-1.5 hover:bg-muted/70 transition-colors ${dividerClass}`}
                            >
                              {rowInner}
                            </Link>
                          </Tooltip>
                        )
                      }

                      return (
                        <Tooltip key={item.id} content={item.name} delayMs={600} hideDelayMs={80}>
                          <div className={`flex flex-col gap-1 py-1.5 ${dividerClass}`}>
                            {rowInner}
                          </div>
                        </Tooltip>
                      )
                    })}
                  </div>

                  {/* CTA Button */}
                  <Link
                    to="/history"
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#DCEAF8] dark:bg-primary/15 py-2 px-3 font-semibold text-xs text-[#1B406F] dark:text-primary hover:bg-[#DCEAF8]/80 dark:hover:bg-primary/25 transition-colors"
                  >
                    <span>Xem lịch sử & ĐRL</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </Link>
                </>
              )
            ) : isSemestersLoading || isSv5tLoading ? (
              <div className="flex flex-col gap-3 animate-pulse">
                <div className="flex justify-center">
                  <Skeleton className="h-4 w-28 rounded" />
                </div>
                <div className="flex items-center justify-between gap-3 pt-1">
                  <Skeleton className="h-24 w-24 rounded-full shrink-0" />
                  <div className="flex-1 flex flex-col items-center gap-2">
                    <Skeleton className="h-3.5 w-20 rounded" />
                    <Skeleton className="h-5 w-24 rounded" />
                  </div>
                </div>
                <div className="flex flex-col gap-2.5 pt-1">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <Skeleton className="h-3 w-28 rounded" />
                        <Skeleton className="h-3 w-10 rounded" />
                      </div>
                      <Skeleton className="h-1.5 w-full rounded" />
                    </div>
                  ))}
                </div>
              </div>
            ) : sv5tError ? (
              <div role="alert" className="flex flex-col items-center gap-2 py-3 text-center">
                <p className="text-xs text-muted-foreground">
                  Không tải được tiến độ Sinh viên 5 tốt.
                </p>
                <button
                  type="button"
                  onClick={() => void refetchSv5t()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Thử lại</span>
                </button>
              </div>
            ) : !sv5tProgress || !activeAcademicYear?.id ? (
              <p className="text-xs text-muted-foreground text-center py-2">
                Chưa có dữ liệu Sinh viên 5 tốt.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-center gap-1.5 text-[#111827] dark:text-foreground font-semibold text-xs tracking-wide text-center">
                  <Award className="h-4 w-4 text-primary shrink-0" />
                  <span>{sv5tAcademicYearLabel}</span>
                </div>

                {/* SV5T Gauge + Eligibility */}
                <div className="flex items-center justify-between gap-3 pt-0.5">
                  <DrlScoreGauge
                    score={sv5tProgress.completedMainCriteria}
                    maxScore={sv5tProgress.totalMainCriteria || 5}
                    classification={
                      sv5tProgress.isEligible
                        ? 'Xuất sắc'
                        : sv5tProgress.completedMainCriteria >= 3
                          ? 'Khá'
                          : 'Trung bình'
                    }
                    size={96}
                  />

                  <div className="flex-1 flex flex-col items-center justify-center text-center min-w-0">
                    <span className="text-xs font-normal text-muted-foreground">Tiêu chuẩn đạt:</span>
                    <span
                      className={`font-k2d font-bold text-base tracking-tight ${
                        sv5tProgress.isEligible
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-foreground'
                      }`}
                    >
                      {sv5tProgress.isEligible
                        ? 'Đủ điều kiện'
                        : `${sv5tProgress.completedMainCriteria}/${sv5tProgress.totalMainCriteria || 5} tiêu chuẩn`}
                    </span>
                  </div>
                </div>

                {/* 5-standard breakdown */}
                <div className="flex flex-col gap-1 pt-0.5">
                  {sv5tProgress.criteria.map((std, idx) => {
                    const requiredCount = std.requiredChildren || std.totalChildren || 1
                    const rawPct = std.isCompleted
                      ? 100
                      : (std.completionPercentage ??
                        (std.totalChildren > 0
                          ? Math.round((std.completedChildren / requiredCount) * 100)
                          : 0))
                    const pct = Math.min(100, Math.max(0, rawPct))
                    const isLast = idx === sv5tProgress.criteria.length - 1
                    const dividerClass = !isLast
                      ? 'border-b border-[#E5E7EB]/80 dark:border-border/60'
                      : ''

                    const rowInner = (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[11px] text-foreground truncate min-w-0 flex-1">
                            {std.name}
                          </span>
                          <span className="flex items-center gap-1 font-semibold text-[11px] text-foreground shrink-0">
                            {std.isCompleted ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 stroke-[2.75]" />
                            ) : (
                              <>
                                <span>
                                  {std.completedChildren}/{requiredCount}
                                </span>
                                <ChevronRight className="h-3 w-3 text-muted-foreground group-hover:text-primary transition-colors" />
                              </>
                            )}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#E5E7EB] dark:bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              std.isCompleted
                                ? 'bg-emerald-600 dark:bg-emerald-500'
                                : 'bg-[#008CCC] dark:bg-sky-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </>
                    )

                    if (!std.isCompleted) {
                      return (
                        <Tooltip
                          key={std.criteriaId}
                          content={std.name}
                          delayMs={600}
                          hideDelayMs={80}
                        >
                          <Link
                            to={`/events?criteriaId=${std.criteriaId}&status=OPEN_REGISTRATION`}
                            className={`group flex flex-col gap-1 rounded-lg px-1.5 py-1.5 -mx-1.5 hover:bg-muted/70 transition-colors ${dividerClass}`}
                          >
                            {rowInner}
                          </Link>
                        </Tooltip>
                      )
                    }

                    return (
                      <Tooltip
                        key={std.criteriaId}
                        content={std.name}
                        delayMs={600}
                        hideDelayMs={80}
                      >
                        <div className={`flex flex-col gap-1 py-1.5 ${dividerClass}`}>
                          {rowInner}
                        </div>
                      </Tooltip>
                    )
                  })}
                </div>

                {/* CTA Button */}
                <Link
                  to="/sv5t"
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#DCEAF8] dark:bg-primary/15 py-2 px-3 font-semibold text-xs text-[#1B406F] dark:text-primary hover:bg-[#DCEAF8]/80 dark:hover:bg-primary/25 transition-colors"
                >
                  <span>Xem chi tiết SV 5 Tốt</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </Link>
              </>
            )}
          </>
        )}
      </div>

      {/* 2. Interactive Calendar Widget with Real Registered Events */}
      <EventCalendarWidget registeredEvents={registeredEvents} />

      {/* Bottom spacer for sidebar scroll breathing room */}
      <div className="h-16 w-full shrink-0" aria-hidden="true" />
    </aside>
  )
}
