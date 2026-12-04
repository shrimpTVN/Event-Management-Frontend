import { notify } from '@/shared/lib/notify'
import { Button } from '@/components/ui/button'
import React, { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Loader2, ChevronDown, ChevronUp, CalendarCheck, Ban, GraduationCap } from 'lucide-react'
import { apiClient } from '@/shared'
import {
  CancelRegistrationConfirmModal,
  RegistrationResultModal,
} from '@/shared/components/EventRegistrationModals'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/features/auth'
import { canCancelRegistration } from '@/shared/utils/registrationEligibility'
import { getApiErrorCode, resolveApiErrorMessage } from '@/shared/utils/apiError'
import { useTimeBoundary } from '@/shared/hooks/useTimeBoundary'
import {
  userRegistrationsQueryKey,
  type UserRegistrationMap,
} from '@/shared/services/userRegistrations'

export interface RegisterButtonProps {
  eventId: string | number
  eventTitle?: string
  schoolName?: string
  dateClose?: string | null
  isRegistered?: boolean
  registrationStatus?: 'REGISTERED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | string
  disabled?: boolean
  disabledReason?: 'closed' | 'full' | 'unavailable'
  className?: string
  size?: 'sm' | 'md' | 'lg'
  compact?: boolean
  label?: string
  onRegisteredClick?: () => void
  onRegisterSuccess?: () => void
  onCancelSuccess?: () => void
}

/**
 * RegisterButton Component matching Figma Specs:
 * - Button variants: Node 872:5539 (Default, Hover, Pressed, Focus, Disabled, Loading, Success, SuccessOpen, Error)
 * - Overlay dropdown: Node 910:4855 (Quản lý sự kiện, Hủy đăng ký)
 */
export const RegisterButton: React.FC<RegisterButtonProps> = ({
  eventId,
  eventTitle,
  schoolName,
  dateClose,
  isRegistered: initialRegistered = false,
  registrationStatus: initialStatus,
  disabled = false,
  disabledReason = 'unavailable',
  className = '',
  size = 'md',
  compact = false,
  label,
  onRegisteredClick,
  onRegisterSuccess,
  onCancelSuccess,
}) => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { isAuthenticated, user } = useAuthStore()
  const [showProfilePrompt, setShowProfilePrompt] = useState(false)
  const [isRegistered, setIsRegistered] = useState(initialRegistered)
  const [registrationStatus, setRegistrationStatus] = useState<string | undefined>(initialStatus)
  const now = useTimeBoundary(dateClose)
  const canCancel = canCancelRegistration({ status: registrationStatus, dateClose }, now)
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [feedbackModal, setFeedbackModal] = useState<{
    isOpen: boolean
    variant: 'success' | 'error'
    title: string
    message: string
    requiresProfile?: boolean
    showHistoryAction?: boolean
  }>({
    isOpen: false,
    variant: 'error',
    title: '',
    message: '',
    requiresProfile: false,
    showHistoryAction: false,
  })
  const closeFeedbackModal = () => setFeedbackModal((prev) => ({ ...prev, isOpen: false }))
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  // Sync prop changes
  useEffect(() => {
    setIsRegistered(initialRegistered)
  }, [initialRegistered])

  useEffect(() => {
    setRegistrationStatus(initialStatus)
  }, [initialStatus])

  // Smart positioning calculation (flips upward if near bottom of viewport)
  const updatePosition = () => {
    if (!buttonRef.current) return
    const rect = buttonRef.current.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const shouldOpenUpward = spaceBelow < 120 // ~90px menu height + margin

    const right = Math.max(8, window.innerWidth - rect.right)

    if (shouldOpenUpward) {
      setDropdownStyle({
        position: 'fixed',
        bottom: `${window.innerHeight - rect.top + 6}px`,
        right: `${right}px`,
        zIndex: 9999,
      })
    } else {
      setDropdownStyle({
        position: 'fixed',
        top: `${rect.bottom + 6}px`,
        right: `${right}px`,
        zIndex: 9999,
      })
    }
  }

  // Recalculate position on open, scroll, or resize
  useEffect(() => {
    if (!isOpen) return
    updatePosition()

    const handleScrollOrResize = () => {
      updatePosition()
    }

    window.addEventListener('scroll', handleScrollOrResize, true)
    window.addEventListener('resize', handleScrollOrResize)
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true)
      window.removeEventListener('resize', handleScrollOrResize)
    }
  }, [isOpen])

  // Close dropdown on click outside
  useEffect(() => {
    if (!isOpen) return
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        buttonRef.current &&
        !buttonRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  // Handle register action (Quick register)
  const handleRegister = async () => {
    if (disabled || isLoading) return

    // 1. Kiểm tra đăng nhập
    if (!isAuthenticated || !user) {
      navigate(`/login?redirect=${encodeURIComponent(window.location.pathname)}`)
      return
    }

    // 2. Kiểm tra thông tin sinh viên - chỉ yêu cầu khi sinh viên chưa hoàn thiện hồ sơ
    if (user.role === 'STUDENT' && (user.isProfileComplete === false || !user.studentId)) {
      setShowProfilePrompt(true)
      return
    }

    setIsLoading(true)

    try {
      await apiClient.post(`/registrations/me/events/${eventId}`)

      setIsRegistered(true)
      setRegistrationStatus('REGISTERED')
      queryClient.setQueryData<UserRegistrationMap>(
        userRegistrationsQueryKey(isAuthenticated, user?.id),
        (old) => ({ ...old, [String(eventId)]: 'REGISTERED' })
      )
      onRegisterSuccess?.()
      queryClient.invalidateQueries({ queryKey: ['events'] })
      queryClient.invalidateQueries({ queryKey: ['registrations'] })
      queryClient.invalidateQueries({ queryKey: ['fanpage'] })
      setFeedbackModal({
        isOpen: true,
        variant: 'success',
        title: 'Đăng ký sự kiện thành công',
        message: eventTitle
          ? `Bạn đã đăng ký tham gia sự kiện "${eventTitle}" thành công. Vui lòng theo dõi lịch trình và điểm danh đúng giờ.`
          : 'Bạn đã đăng ký tham gia sự kiện thành công. Vui lòng theo dõi lịch trình và điểm danh đúng giờ.',
        requiresProfile: false,
        showHistoryAction: true,
      })
    } catch (err: any) {
      void queryClient.invalidateQueries({ queryKey: ['events', 'registration-counts'] })
      console.error('Registration failed:', err)
      const code = getApiErrorCode(err)
      const rawMsg = (err?.response?.data?.message || '').toString().toLowerCase()

      if (code === 'USER.001' || rawMsg.includes('student profile')) {
        useAuthStore.getState().updateUser({ isProfileComplete: false })
        setShowProfilePrompt(true)
        return
      }

      if (
        code === 'EVENT.006' ||
        rawMsg.includes('had registered') ||
        rawMsg.includes('already registered')
      ) {
        setIsRegistered(true)
      }

      let message: string
      let requiresProfile = false

      if (rawMsg.includes('only open to students from the designated school')) {
        message = schoolName
          ? `Sự kiện này chỉ dành cho sinh viên thuộc ${schoolName}.`
          : 'Sự kiện này chỉ dành cho sinh viên thuộc khoa/trường được chỉ định.'
      } else if (rawMsg.includes('update your gender')) {
        message =
          'Vui lòng cập nhật giới tính (Nam hoặc Nữ) trong hồ sơ trước khi đăng ký sự kiện này.'
        requiresProfile = true
      } else {
        message = resolveApiErrorMessage(
          err,
          'Đã có lỗi xảy ra trong quá trình đăng ký sự kiện. Vui lòng thử lại sau hoặc liên hệ Ban tổ chức.'
        )
      }

      setFeedbackModal({
        isOpen: true,
        variant: 'error',
        title: 'Đăng ký không thành công',
        message,
        requiresProfile,
        showHistoryAction: false,
      })
    } finally {
      setIsLoading(false)
    }
  }

  // Handle cancel registration action
  const handleCancelRegistration = async () => {
    if (!canCancelRegistration({ status: registrationStatus, dateClose })) {
      setShowCancelConfirm(false)
      return
    }
    setCancelError('')
    setIsLoading(true)
    setIsCancelling(true)
    setIsOpen(false)

    try {
      await apiClient.patch(`/registrations/me/events/${eventId}/cancel`, {
        reason: 'Hủy đăng ký từ giao diện',
      })
      setIsRegistered(false)
      setRegistrationStatus('CANCELLED')
      queryClient.setQueryData<UserRegistrationMap>(
        userRegistrationsQueryKey(isAuthenticated, user?.id),
        (old) => {
          const next = { ...old }
          delete next[String(eventId)]
          return next
        }
      )
      onCancelSuccess?.()
      queryClient.invalidateQueries({ queryKey: ['events'] })
      queryClient.invalidateQueries({ queryKey: ['registrations'] })
      queryClient.invalidateQueries({ queryKey: ['fanpage'] })
      setShowCancelConfirm(false)
      notify.success('Đã hủy đăng ký', `cancel-registration:${eventId}`)
      setCancelError('')
    } catch (err: unknown) {
      setCancelError(resolveApiErrorMessage(err, 'Không thể hủy đăng ký. Vui lòng thử lại.'))
    } finally {
      setIsLoading(false)
      setIsCancelling(false)
    }
  }

  // Main button click dispatcher
  const handleButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()

    if (isLoading) return

    if (isRegistered) {
      if (onRegisteredClick) {
        onRegisteredClick()
        return
      }
      // Toggle dropdown overlay (always allowed for registered users)
      setIsOpen((prev) => !prev)
    } else if (!disabled) {
      handleRegister()
    }
  }

  // Sizing styles
  const sizeClasses = {
    sm: 'h-11 md:h-7 px-2.5 text-xs whitespace-nowrap',
    md: 'h-11 md:h-8 px-3 text-xs whitespace-nowrap',
    lg: 'h-11 md:h-10 px-4 text-sm font-semibold whitespace-nowrap',
  }[size]
  const actionLabel = isLoading
    ? 'Đang xử lý'
    : isRegistered
      ? label ||
        (registrationStatus === 'COMPLETED'
          ? 'Đã hoàn thành'
          : registrationStatus === 'CHECKED_IN'
            ? 'Đang tham gia'
            : 'Đã đăng ký')
      : disabled
        ? disabledReason === 'closed'
          ? 'Đã đóng đăng ký'
          : disabledReason === 'full'
            ? 'Đã đủ chỗ'
            : 'Không thể đăng ký'
        : label || 'Đăng ký ngay'

  const isFullWidth = /(^|\s)w-full(\s|$)/.test(className)

  return (
    <div
      className={`relative ${isFullWidth ? 'block w-full' : 'inline-block'} text-left select-none`}
    >
      {/* 1. Main Button */}
      <Button
        variant="chip"
        ref={buttonRef}
        type="button"
        onClick={handleButtonClick}
        disabled={isLoading || (!isRegistered && disabled)}
        aria-label={actionLabel}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold font-heading transition-colors duration-150 shadow-2xs whitespace-nowrap focus-visible:outline-none ${sizeClasses} ${
          isLoading
            ? 'bg-[#72A8DE] hover:bg-[#72A8DE] text-white cursor-wait'
            : isRegistered
              ? registrationStatus === 'COMPLETED'
                ? 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white hover:text-white cursor-pointer shadow-xs focus-visible:ring-2 focus-visible:ring-emerald-500/40'
                : 'bg-[#16A34A] hover:bg-emerald-700 active:bg-emerald-800 text-white hover:text-white cursor-pointer shadow-xs focus-visible:ring-2 focus-visible:ring-emerald-500/40'
              : disabled
                ? 'bg-[#F3F4F6] dark:bg-muted text-[#6B7280] dark:text-muted-foreground border border-[#E5E7EB] dark:border-border cursor-not-allowed shadow-none'
                : 'bg-[#1F5CA9] hover:bg-[#1B4B8A] active:bg-[#1B406F] text-white hover:text-white cursor-pointer focus-visible:ring-2 focus-visible:ring-primary/30'
        } ${className}`}
      >
        {compact && !isLoading && !isRegistered && <CalendarCheck className="h-5 w-5 shrink-0" />}
        {isLoading ? (
          <>
            <Loader2
              className={`h-3.5 w-3.5 animate-spin shrink-0 ${compact ? 'text-primary' : 'text-white'}`}
            />
            <span>Đang xử lý</span>
          </>
        ) : isRegistered ? (
          <>
            <span>
              {label ||
                (registrationStatus === 'COMPLETED'
                  ? compact
                    ? 'Hoàn tất'
                    : 'Đã hoàn thành'
                  : registrationStatus === 'CHECKED_IN'
                    ? compact
                      ? 'Tham gia'
                      : 'Đang tham gia'
                    : 'Đã đăng ký')}
            </span>
            {!onRegisteredClick &&
              (isOpen ? (
                <ChevronUp className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
              ))}
          </>
        ) : disabled ? (
          <span>
            {disabledReason === 'closed'
              ? compact
                ? 'Đã đóng'
                : 'Đã đóng đăng ký'
              : disabledReason === 'full'
                ? compact
                  ? 'Đủ chỗ'
                  : 'Đã đủ chỗ'
                : compact
                  ? 'Tạm khóa'
                  : 'Không thể đăng ký'}
          </span>
        ) : (
          <span>{label || (compact ? 'Đăng ký' : 'Đăng ký ngay')}</span>
        )}
      </Button>

      {/* 2. Overlay Dropdown Menu (Figma Node 910:4855) - Rendered via Portal to avoid overflow clipping */}
      {isOpen &&
        isRegistered &&
        dropdownStyle &&
        createPortal(
          <div
            ref={menuRef}
            style={dropdownStyle}
            className="min-w-[150px] w-max bg-white dark:bg-card border border-[#E5E7EB] dark:border-border rounded-lg shadow-md py-1 overflow-hidden animate-in fade-in zoom-in-95 duration-150 select-none pointer-events-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Item 1: Xem lịch sử tham gia */}
            <Button
              variant="ghost"
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setIsOpen(false)
                navigate('/history')
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#374151] dark:text-foreground hover:bg-muted/70 transition-colors text-left cursor-pointer"
            >
              <CalendarCheck className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span>Xem lịch sử tham gia</span>
            </Button>

            {/* Chỉ cho phép Hủy đăng ký nếu sự kiện CHƯA điểm danh và CHƯA hoàn thành */}
            {canCancel && (
              <>
                <div className="h-[1px] bg-[#E5E7EB] dark:bg-border my-0.5" />
                <Button
                  variant="ghost"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setIsOpen(false)
                    setCancelError('')
                    setShowCancelConfirm(true)
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#C7212B] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors text-left cursor-pointer"
                >
                  <Ban className="h-3.5 w-3.5 text-[#C7212B] dark:text-red-400 shrink-0" />
                  <span>Hủy đăng ký</span>
                </Button>
              </>
            )}
          </div>,
          document.body
        )}

      {/* 3. Modal xác nhận hủy đăng ký */}
      <CancelRegistrationConfirmModal
        isOpen={showCancelConfirm && canCancel}
        onClose={() => setShowCancelConfirm(false)}
        onConfirm={() => void handleCancelRegistration()}
        eventTitle={eventTitle}
        isLoading={isCancelling}

        errorMessage={cancelError}
      />

      {/* 4. Modal popup thông báo kết quả (thành công / thất bại) */}
      <RegistrationResultModal
        isOpen={feedbackModal.isOpen}
        onClose={closeFeedbackModal}
        variant={feedbackModal.variant}
        title={feedbackModal.title}
        description={feedbackModal.message}
        primaryActionLabel={
          feedbackModal.requiresProfile
            ? 'Cập nhật hồ sơ'
            : feedbackModal.variant === 'success'
              ? 'Đóng'
              : 'Đã hiểu'
        }
        primaryActionIcon={
          feedbackModal.requiresProfile ? (
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
          ) : undefined
        }
        onPrimaryAction={
          feedbackModal.requiresProfile
            ? () => {
                closeFeedbackModal()
                navigate(
                  `/onboarding/student?redirect=${encodeURIComponent(window.location.pathname)}`
                )
              }
            : closeFeedbackModal
        }
        secondaryActionLabel={
          feedbackModal.requiresProfile
            ? 'Đã hiểu'
            : feedbackModal.showHistoryAction
              ? 'Xem lịch sử'
              : undefined
        }
        secondaryActionIcon={
          feedbackModal.showHistoryAction ? (
            <CalendarCheck className="h-4 w-4" aria-hidden="true" />
          ) : undefined
        }
        onSecondaryAction={
          feedbackModal.requiresProfile
            ? closeFeedbackModal
            : feedbackModal.showHistoryAction
              ? () => {
                  closeFeedbackModal()
                  navigate('/history')
                }
              : undefined
        }
      />

      {/* 5. Modal yêu cầu hoàn thiện thông tin sinh viên trước khi đăng ký sự kiện */}
      <RegistrationResultModal
        isOpen={showProfilePrompt}
        onClose={() => setShowProfilePrompt(false)}
        variant="profile"
        title="Yêu cầu thông tin sinh viên"
        description="Để đăng ký tham gia sự kiện và được ghi nhận điểm rèn luyện, bạn cần cập nhật thông tin cá nhân (MSSV, lớp, ngành học)."
        secondaryActionLabel="Để sau"
        onSecondaryAction={() => setShowProfilePrompt(false)}
        primaryActionLabel="Cập nhật ngay"
        onPrimaryAction={() => {
          setShowProfilePrompt(false)
          navigate(`/onboarding/student?redirect=${encodeURIComponent(window.location.pathname)}`)
        }}
      />
    </div>
  )
}
