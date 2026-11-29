import { canStudentSelfCheck } from '@/shared/utils/attendanceConfig'
import { canCancelRegistration } from '@/shared/utils/registrationEligibility'
import { useTimeBoundary } from '@/shared/hooks/useTimeBoundary'
import { Tooltip } from '@/components/ui/tooltip'
import { RegisteredEventBenefits } from './RegisteredEventBenefits'
import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatEventTitle } from '@/shared'
import { type RegisteredEventItem, normalizeHistoryStatus } from '../types/history.types'
import {
  formatDesktopEventDateTime,
  formatUpcomingCountdown,
} from '../utils/historyViewUtils'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'
import { Calendar, Clock, MapPin, Gift, MoreHorizontal, UserX, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  studentAttendanceStep,
  studentAttendanceLabel,
  studentAttendanceBadgeClass,
} from '@/shared/utils/attendanceState'

interface RegisteredEventCardProps {
  event: RegisteredEventItem
  onOpenProofModal: (event: RegisteredEventItem) => void
  onOpenAbsenceModal?: (event: RegisteredEventItem) => void
  onOpenCancelModal: (event: RegisteredEventItem) => void
  onOpenAttendanceModal?: (event: RegisteredEventItem) => void
}

export const RegisteredEventCard: React.FC<RegisteredEventCardProps> = ({
  event,
  onOpenProofModal,
  onOpenAbsenceModal,
  onOpenCancelModal,
  onOpenAttendanceModal,
}) => {
  const navigate = useNavigate()
  const isPhone = useMediaQuery('(max-width: 767px)')
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isDesktopActionsOpen, setIsDesktopActionsOpen] = useState(false)
  const [bannerError, setBannerError] = useState(false)
  const desktopMenuRef = useRef<HTMLDivElement | null>(null)
  const normalizedStatus = normalizeHistoryStatus(event.status)
  const isResultRecorded = event.status === 'RECORDED'
  const title = formatEventTitle(event.title || event.eventName || 'Sự kiện')
  const organizerName = event.organizer?.name || 'Ban Tổ Chức'
  const organizerAvatar = event.organizer?.avatarUrl
  const eventId = event.eventId || event.id || ''

  useEffect(() => {
    setBannerError(false)
  }, [event.bannerUrl])

  useEffect(() => {
    if (!isDesktopActionsOpen) return

    const handleMouseDown = (evt: MouseEvent) => {
      if (desktopMenuRef.current && !desktopMenuRef.current.contains(evt.target as Node)) {
        setIsDesktopActionsOpen(false)
      }
    }

    const handleKeyDown = (evt: KeyboardEvent) => {
      if (evt.key === 'Escape') {
        setIsDesktopActionsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isDesktopActionsOpen])

  // Determine badge styling based on event status
  const getStatusBadge = (extraClassName?: string) => {
    switch (normalizedStatus) {
      case 'UPCOMING':
        return (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium',
              studentAttendanceBadgeClass(event.status),
              extraClassName
            )}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            <span>{studentAttendanceLabel(event.status)}</span>
          </span>
        )
      case 'COMPLETED':
        return (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium',
              studentAttendanceBadgeClass(event.status),
              extraClassName
            )}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            <span>{studentAttendanceLabel(event.status)}</span>
          </span>
        )
      case 'ABSENT':
        return (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FEE2E2] text-[#DC2626] dark:bg-rose-950/60 dark:text-rose-300',
              extraClassName
            )}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] dark:bg-rose-400" />
            <span>Vắng</span>
          </span>
        )
      case 'CANCELLED':
        return (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F3F4F6] text-[#6B7280] dark:bg-muted dark:text-muted-foreground',
              extraClassName
            )}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#6B7280] dark:bg-muted-foreground" />
            <span>Đã hủy</span>
          </span>
        )
      default:
        return null
    }
  }

  const now = useTimeBoundary(event.dateClose)
  const canCancel = canCancelRegistration(event, now)
  const isSelfAttendance = canStudentSelfCheck(event) && studentAttendanceStep(event.status) != null
  const upcomingCountdown =
    normalizedStatus === 'UPCOMING' && event.status !== 'SPENDING_CONFIRM'
      ? formatUpcomingCountdown(event, now)
      : null

  // On mobile, if self-attendance is available and secondary actions exist, show menu ⋯
  const hasSecondaryActions =
    isPhone &&
    isSelfAttendance &&
    (canCancel || (Boolean(onOpenAbsenceModal) && event.canRequestAbsence !== false))

  const handleCardClick = () => {
    navigate(`/events/${eventId}`)
  }

  return (
    <>
      <div
        onClick={handleCardClick}
        className={cn(
          'bg-card border border-border rounded-xl group cursor-pointer',
          isPhone
            ? 'p-3.5 space-y-2.5 transition-all hover:border-primary/40 hover:shadow-xs'
            : 'p-0 flex flex-col justify-between transition-colors duration-150 hover:border-primary/35',
          !isPhone && normalizedStatus === 'CANCELLED' && 'opacity-80 hover:opacity-100'
        )}
      >
        {isPhone ? (
          /* Mobile Shopee-style Order/Event Card */
          <>
            {/* 1. Header row: Organizer on left, Status on right */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-border/40">
              <div className="flex items-center gap-1.5 min-w-0">
                {organizerAvatar ? (
                  <img
                    src={organizerAvatar}
                    alt={organizerName}
                    className="w-4 h-4 rounded-full object-cover shrink-0"
                    onError={(e) => {
                      ;(e.currentTarget as HTMLElement).style.display = 'none'
                    }}
                  />
                ) : null}
                <span className="text-xs font-semibold text-foreground truncate max-w-[190px]">
                  {organizerName}
                </span>
                <VerifiedBadge className="h-3 w-3 shrink-0" />
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span
                  className={cn(
                    'text-xs font-semibold',
                    normalizedStatus === 'UPCOMING' && 'text-amber-600 dark:text-amber-400',
                    normalizedStatus === 'COMPLETED' &&
                      (isResultRecorded
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'),
                    normalizedStatus === 'ABSENT' && 'text-[#DC2626] dark:text-rose-400',
                    normalizedStatus === 'CANCELLED' && 'text-muted-foreground'
                  )}
                >
                  {normalizedStatus === 'ABSENT'
                    ? 'Vắng'
                    : normalizedStatus === 'CANCELLED'
                    ? 'Đã hủy'
                    : studentAttendanceLabel(event.status)}
                </span>
                {hasSecondaryActions && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setIsMenuOpen(true)
                    }}
                    className="p-1 -mr-1 text-muted-foreground hover:text-foreground rounded-full transition-colors cursor-pointer"
                    aria-label="Tùy chọn thao tác"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* 2. Event Body: Poster on left, Title & Info on right */}
            <div className="flex items-start gap-3">
              {event.bannerUrl ? (
                <img
                  src={event.bannerUrl}
                  alt={title}
                  className="w-[76px] h-[76px] rounded-lg object-cover shrink-0 border border-border/60 shadow-2xs"
                  loading="lazy"
                />
              ) : (
                <div className="w-[76px] h-[76px] rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20">
                  <Calendar className="h-7 w-7 text-primary/70" />
                </div>
              )}
              <div className="space-y-1 min-w-0 flex-1 text-left">
                <h3 className="font-heading font-semibold text-[13px] leading-snug line-clamp-2 text-foreground group-hover:text-primary transition-colors">
                  {title}
                </h3>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                  <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="truncate">
                    {event.timeHappen || event.dateHappen || 'Đang cập nhật'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                  <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="truncate">{event.location || 'Hội trường Rùa'}</span>
                </div>
                <div className="flex items-start gap-1.5 text-xs min-w-0 pt-0.5">
                  <Gift className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                    <RegisteredEventBenefits event={event} />
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Action Buttons (Shopee style - aligned to right) */}
            <div className="pt-2 mt-0.5 border-t border-border/40 flex items-center justify-end gap-2">
              {normalizedStatus === 'UPCOMING' && (
                <>
                  {canCancel && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpenCancelModal(event)
                      }}
                      className="h-9 px-3.5 text-xs font-medium text-destructive dark:text-rose-400 bg-card border border-border hover:bg-destructive/10 rounded-lg transition-colors cursor-pointer"
                    >
                      Hủy đăng ký
                    </button>
                  )}
                  {isSelfAttendance && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpenAttendanceModal?.(event)
                      }}
                      className="h-9 px-4 text-xs font-semibold text-white bg-primary hover:bg-primary/90 rounded-lg transition-colors shadow-2xs cursor-pointer"
                    >
                      {studentAttendanceStep(event.status) === 'check-out'
                        ? 'Điểm danh cuối buổi'
                        : 'Điểm danh'}
                    </button>
                  )}
                  {!isSelfAttendance && !canCancel && event.status !== 'SPENDING_CONFIRM' && (
                    <span className="text-xs font-medium text-muted-foreground py-1">
                      {studentAttendanceLabel(event.status)}
                    </span>
                  )}
                </>
              )}

              {normalizedStatus === 'COMPLETED' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpenProofModal(event)
                  }}
                  className="h-9 px-4 text-xs font-semibold text-primary dark:text-blue-400 bg-card border border-primary/50 hover:bg-primary/5 rounded-lg transition-all text-center cursor-pointer shadow-2xs"
                >
                  Xem minh chứng
                </button>
              )}

              {normalizedStatus === 'ABSENT' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpenProofModal(event)
                  }}
                  className="h-9 px-4 text-xs font-semibold text-[#A01F26] bg-[#FEE2E2] hover:bg-[#FCDCDC] border border-[#FCA5A5] rounded-lg transition-colors text-center cursor-pointer"
                >
                  Khiếu nại / Minh chứng
                </button>
              )}

              {normalizedStatus === 'CANCELLED' && (
                <span className="text-xs font-medium text-muted-foreground py-1">
                  Đã hủy đăng ký
                </span>
              )}
            </div>
          </>
        ) : (
          /* Desktop Card Layout (Poster-first, consistent alignment, sleek h-9 footer) */
          <>
            {/* Cover Poster Header */}
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-t-xl bg-muted/40 border-b border-border/50 shrink-0">
              {event.bannerUrl && !bannerError ? (
                <>
                  <img
                    src={event.bannerUrl}
                    alt={title}
                    loading="lazy"
                    onError={() => setBannerError(true)}
                    className="h-full w-full object-cover"
                  />
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/35 via-black/10 to-transparent"
                    aria-hidden="true"
                  />
                </>
              ) : (
                <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-brand-subtle/75 via-muted/40 to-muted/80 text-primary/55">
                  <Calendar className="h-8 w-8" />
                </div>
              )}

              {/* Floating Status Badge */}
              <div className="absolute top-2.5 left-2.5 z-10">
                {getStatusBadge('shadow-xs backdrop-blur-xs ring-1 ring-black/5 dark:ring-white/10')}
              </div>

              {/* Floating Upcoming Countdown Chip */}
              {upcomingCountdown && (
                <span className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-background/90 dark:bg-card/90 text-foreground backdrop-blur-xs shadow-xs ring-1 ring-black/5 dark:ring-white/10">
                  <Clock className="h-3 w-3 text-primary shrink-0" />
                  <span>{upcomingCountdown}</span>
                </span>
              )}
            </div>

            {/* Body + Footer */}
            <div className="p-4 flex flex-col flex-1 justify-between gap-3">
              <div className="space-y-3">
                {/* Title & Organizer */}
                <div className="space-y-1.5 min-w-0">
                  <h3 className="font-heading font-semibold text-sm leading-snug line-clamp-2 min-h-[2.5rem] text-foreground group-hover:text-primary transition-colors">
                    {title}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
                    {organizerAvatar ? (
                      <img
                        src={organizerAvatar}
                        alt={organizerName}
                        className="w-4 h-4 rounded-full object-cover shrink-0"
                        onError={(e) => {
                          ;(e.currentTarget as HTMLElement).style.display = 'none'
                        }}
                      />
                    ) : null}
                    <p className="truncate">{organizerName}</p>
                    <VerifiedBadge className="h-3.5 w-3.5 shrink-0" />
                  </div>
                </div>

                {/* Info List (Thời gian, Địa điểm, Quyền lợi) */}
                <div className="space-y-2 pt-0.5 text-left">
                  <div className="flex items-center gap-2 text-xs text-foreground min-w-0">
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate">{formatDesktopEventDateTime(event)}</span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-foreground min-w-0">
                    <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <Tooltip content={event.location || 'Chưa cập nhật địa điểm'}>
                      <span className={cn('truncate', !event.location && 'text-muted-foreground')}>
                        {event.location || 'Chưa cập nhật địa điểm'}
                      </span>
                    </Tooltip>
                  </div>

                  <div className="flex items-start gap-2 text-xs min-w-0 pt-0.5">
                    <Gift className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                      <RegisteredEventBenefits event={event} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Footer */}
              <div className="pt-3 mt-auto border-t border-border/50 flex items-center gap-2">
                {normalizedStatus === 'UPCOMING' && (
                  <>
                    {isSelfAttendance && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpenAttendanceModal?.(event)
                        }}
                        className={cn(
                          'inline-flex items-center justify-center h-9 px-3.5 text-xs font-semibold text-white bg-primary hover:bg-primary/90 rounded-lg transition-colors shadow-2xs text-center cursor-pointer',
                          canCancel ? 'flex-1 min-w-0' : 'w-full'
                        )}
                      >
                        {studentAttendanceStep(event.status) === 'check-out'
                          ? 'Điểm danh cuối buổi'
                          : 'Điểm danh'}
                      </button>
                    )}

                    {isSelfAttendance && canCancel && (
                      <div
                        ref={desktopMenuRef}
                        className="relative shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setIsDesktopActionsOpen((prev) => !prev)
                          }}
                          aria-label="Tùy chọn thêm"
                          aria-expanded={isDesktopActionsOpen}
                          aria-haspopup="menu"
                          className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>

                        {isDesktopActionsOpen && (
                          <div
                            role="menu"
                            aria-label="Thao tác thêm"
                            className="absolute right-0 bottom-full mb-1.5 z-30 min-w-[152px] rounded-xl border border-border bg-card p-1.5 shadow-lg"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={(e) => {
                                e.stopPropagation()
                                setIsDesktopActionsOpen(false)
                                onOpenCancelModal(event)
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-destructive dark:text-rose-400 hover:bg-destructive/10 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5 shrink-0" />
                              <span>Hủy đăng ký</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {!isSelfAttendance && canCancel && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpenCancelModal(event)
                        }}
                        className="w-full inline-flex items-center justify-center h-9 px-3.5 text-xs font-medium text-destructive dark:text-rose-400 bg-transparent border border-border hover:bg-destructive/10 hover:border-destructive/30 rounded-lg transition-colors cursor-pointer"
                      >
                        Hủy đăng ký
                      </button>
                    )}

                    {!isSelfAttendance && !canCancel && (
                      <span className="w-full h-9 inline-flex items-center justify-center text-xs font-medium text-muted-foreground">
                        {event.status === 'SPENDING_CONFIRM'
                          ? 'Đang chờ xác nhận minh chứng'
                          : studentAttendanceLabel(event.status)}
                      </span>
                    )}
                  </>
                )}

                {normalizedStatus === 'COMPLETED' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpenProofModal(event)
                    }}
                    className="w-full inline-flex items-center justify-center h-9 px-3.5 text-xs font-semibold text-primary dark:text-blue-400 bg-card border border-primary/40 hover:border-primary hover:bg-primary/5 dark:hover:bg-blue-950/20 rounded-lg transition-all text-center cursor-pointer shadow-2xs"
                  >
                    Xem minh chứng
                  </button>
                )}

                {normalizedStatus === 'ABSENT' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpenProofModal(event)
                    }}
                    className="w-full inline-flex items-center justify-center h-9 px-3.5 text-xs font-semibold text-[#A01F26] bg-[#FEE2E2] hover:bg-[#FCDCDC] border border-[#FCA5A5]/60 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/60 rounded-lg transition-colors text-center cursor-pointer"
                  >
                    Khiếu nại / Minh chứng
                  </button>
                )}

                {normalizedStatus === 'CANCELLED' && (
                  <span className="w-full h-9 inline-flex items-center justify-center text-xs font-medium text-muted-foreground">
                    Đã hủy đăng ký
                  </span>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Mobile action sheet for secondary options */}
      {hasSecondaryActions && (
        <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
          <SheetContent
            side="bottom"
            className="rounded-t-2xl px-4 pt-4 pb-[max(20px,env(safe-area-inset-bottom))] flex flex-col gap-2"
          >
            <SheetHeader className="pb-2 border-b border-border/60 text-left">
              <SheetTitle className="text-sm font-semibold font-heading text-foreground">
                Tùy chọn sự kiện
              </SheetTitle>
            </SheetHeader>
            <div className="flex flex-col gap-1 py-1">
              {onOpenAbsenceModal && event.canRequestAbsence !== false && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setIsMenuOpen(false)
                    onOpenAbsenceModal(event)
                  }}
                  className="flex items-center gap-2.5 w-full py-3 px-3 text-xs font-medium text-foreground hover:bg-muted/60 rounded-lg transition-colors cursor-pointer text-left"
                >
                  <UserX className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span>Gửi đơn xin vắng</span>
                </button>
              )}
              {canCancel && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setIsMenuOpen(false)
                    onOpenCancelModal(event)
                  }}
                  className="flex items-center gap-2.5 w-full py-3 px-3 text-xs font-medium text-destructive hover:bg-destructive/10 rounded-lg transition-colors cursor-pointer text-left"
                >
                  <Trash2 className="h-4 w-4 text-destructive shrink-0" />
                  <span>Hủy đăng ký sự kiện</span>
                </button>
              )}
            </div>
          </SheetContent>
        </Sheet>
      )}
    </>
  )
}
