import React, { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, AlertCircle, ChevronDown, Check } from 'lucide-react'
import { staffProfileSchema, type StaffProfileInput } from '../types/auth.schemas'
import { RoleEnum } from '../types/auth.types'
import { authService } from '../services/authService'
import { useAuthStore } from '../store/authStore'
import { isStudentUser, sanitizeRedirectPath } from '../utils/authUtils'
import {
  extractApiFieldErrors,
  getApiErrorCode,
  resolveApiErrorMessage,
} from '@/shared/utils/apiError'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { cn } from '@/shared/utils/cn'
import { AuthLayoutWrapper } from './AuthLayoutWrapper'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CTU_DEPARTMENTS, CTU_POSITIONS, extractStaffIdFromEmail } from '../utils/staffProfileUtils'

const controlClass = 'h-11 text-base sm:text-sm'
const invalidClass = 'border-destructive focus:border-destructive focus:ring-destructive/20'
const lockedControlClass = 'bg-muted/60 text-muted-foreground disabled:opacity-100 dark:bg-muted/60'

interface PositionComboboxProps {
  id?: string
  value: string
  onChange: (val: string) => void
  error?: boolean
  describedBy?: string
  placeholder?: string
}

export const PositionCombobox: React.FC<PositionComboboxProps> = ({
  id,
  value,
  onChange,
  error,
  describedBy,
  placeholder = 'Chọn gợi ý hoặc tự nhập chức vụ...',
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  const trimmedVal = (value || '').trim().toLowerCase()
  const filteredPositions = CTU_POSITIONS.filter((pos) => pos.toLowerCase().includes(trimmedVal))

  const isExactMatch = CTU_POSITIONS.some((pos) => pos.toLowerCase() === trimmedVal)
  const isCustomValue = Boolean(trimmedVal) && !isExactMatch

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Input
          id={id}
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value)
            setIsOpen(true)
          }}
          onFocus={() => setIsOpen(true)}
          placeholder={placeholder}
          aria-expanded={isOpen}
          aria-invalid={error}
          aria-describedby={describedBy}
          className={cn(controlClass, 'pr-10', error && invalidClass)}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setIsOpen((prev) => !prev)}
          className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground"
          aria-label="Gợi ý chức vụ"
          aria-expanded={isOpen}
        >
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          />
        </Button>
      </div>

      {isOpen && (
        <div className="absolute inset-x-0 top-full z-50 mt-1.5 max-h-60 overflow-y-auto rounded-lg border border-border bg-popover py-1 text-sm text-popover-foreground shadow-lg">
          {filteredPositions.length > 0 ? (
            filteredPositions.map((pos) => {
              const isSelected = trimmedVal === pos.toLowerCase()
              return (
                <Button
                  key={pos}
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    onChange(pos)
                    setIsOpen(false)
                  }}
                  className={cn(
                    'h-auto min-h-8 w-full justify-between gap-2 whitespace-normal rounded-none px-3.5 py-2 text-left font-normal',
                    isSelected && 'bg-primary/10 text-primary font-medium'
                  )}
                >
                  <span>{pos}</span>
                  {isSelected && <Check className="h-4 w-4 text-primary shrink-0" />}
                </Button>
              )
            })
          ) : (
            <div className="px-3.5 py-2.5 text-xs text-muted-foreground italic">
              Không có gợi ý chức vụ khớp
            </div>
          )}

          {isCustomValue && (
            <div className="mt-1 border-t border-border pt-1">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsOpen(false)}
                className="h-auto min-h-8 w-full justify-start whitespace-normal rounded-none px-3.5 py-2 text-left text-xs text-primary"
              >
                <span>
                  Sử dụng chức vụ tự nhập: <strong>"{value}"</strong>
                </span>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export const StaffProfileForm: React.FC<{ forFanpageRegistration?: boolean }> = ({
  forFanpageRegistration = false,
}) => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user, updateUser } = useAuthStore()

  const pendingRaw =
    typeof window !== 'undefined' ? sessionStorage.getItem('pending_registration') : null
  const pending = pendingRaw ? JSON.parse(pendingRaw) : null

  const defaultEmail = forFanpageRegistration
    ? user?.email || ''
    : searchParams.get('email') || user?.email || pending?.email || ''
  const initialStaffId = extractStaffIdFromEmail(defaultEmail)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [studentId, setStudentId] = useState<string | null>(null)
  const [isCheckingProfile, setIsCheckingProfile] = useState(forFanpageRegistration)
  const [identityError, setIdentityError] = useState<string | null>(null)
  const studentAccount = forFanpageRegistration && isStudentUser(user)
  const canSubmit = !isCheckingProfile && !identityError && (!studentAccount || Boolean(studentId))
  const redirect = forFanpageRegistration
    ? '/register/fanpage'
    : sanitizeRedirectPath(searchParams.get('redirect'), '/staff/fanpages')

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<StaffProfileInput>({
    resolver: zodResolver(staffProfileSchema),
    defaultValues: {
      fullName: forFanpageRegistration ? user?.name || '' : '',
      staffId: studentAccount ? '' : initialStaffId,
      department: '',
      position: '',
      workEmail: defaultEmail,
      phoneNumber: '',
      termsAccepted: true,
    },
  })

  // Theo dõi email và đồng bộ tự động mã cán bộ khi email được cập nhật
  useEffect(() => {
    register('position')
    if (defaultEmail) {
      setValue('workEmail', defaultEmail)
      const sid = studentAccount ? '' : extractStaffIdFromEmail(defaultEmail)
      if (sid) {
        setValue('staffId', sid)
      }
    }
  }, [defaultEmail, studentAccount, setValue, register])

  useEffect(() => {
    if (!forFanpageRegistration) return
    let active = true
    setIsCheckingProfile(true)
    setIdentityError(null)
    setStudentId(null)

    const loadProfile = async () => {
      try {
        const result = await authService.getFanpageRegistrationEligibility()
        if (!active) return
        if (result.status === 'ELIGIBLE') {
          navigate('/register/fanpage', { replace: true })
          return
        }
        if (!studentAccount) return
        const profile = await authService.getCurrentUser()
        if (!active) return
        const storedId = profile?.studentProfile?.studentId
        const profileId = typeof storedId === 'string' ? storedId.trim() : ''
        const email = typeof profile?.email === 'string' ? profile.email.trim() : ''
        const emailId = email.match(/([a-z][0-9]{7})@student\.ctu\.edu\.vn$/i)?.[1]
        const resolvedId = (profileId || emailId || '').toUpperCase()
        if (!resolvedId || resolvedId.length > 20) {
          setIdentityError(
            'Chưa xác định được mã số sinh viên từ tài khoản. Vui lòng liên hệ Ban quản trị để kiểm tra.'
          )
          return
        }
        setStudentId(resolvedId)
        setValue('staffId', resolvedId)
      } catch (error) {
        if (active)
          setIdentityError(
            resolveApiErrorMessage(
              error,
              'Không tải được thông tin tài khoản. Vui lòng tải lại trang.'
            )
          )
      } finally {
        if (active) setIsCheckingProfile(false)
      }
    }
    void loadProfile()
    return () => {
      active = false
    }
  }, [forFanpageRegistration, studentAccount, user?.id, navigate, setValue])

  const departmentValue = watch('department')
  const positionValue = watch('position')

  const onSubmit = async (data: StaffProfileInput) => {
    if (isSubmitting || !canSubmit) return
    try {
      setIsSubmitting(true)
      setApiError(null)
      const updatedUser = await authService.completeStaffProfile(
        { ...data, staffId: studentId ?? data.staffId },
        { forFanpageRegistration, studentAccount }
      )
      if (!studentAccount) {
        updateUser({
          name: data.fullName || updatedUser.name,
          role: updatedUser.role || RoleEnum.FANPAGE_ADMIN,
          isProfileComplete: true,
        })
      }
      navigate(redirect, { replace: true })
    } catch (err: any) {
      const errCode = getApiErrorCode(err)
      const { fields: fieldErrors } = extractApiFieldErrors(err, {
        allowedFields: [
          'fullName',
          'staffId',
          'department',
          'position',
          'orgName',
          'title',
          'firstName',
          'lastName',
          'phoneNumber',
        ],
        aliases: {
          orgName: 'department',
          title: 'position',
          firstName: 'fullName',
          lastName: 'fullName',
        },
      })

      if (errCode === 'STAFF_ID_ALREADY_EXISTS' || errCode === '006') {
        setApiError(
          studentAccount
            ? 'Mã số sinh viên này đã được dùng cho hồ sơ khác. Vui lòng liên hệ Ban quản trị.'
            : 'Mã cán bộ này đã được dùng. Vui lòng kiểm tra lại.'
        )
        setError('staffId', {
          type: 'manual',
          message: studentAccount ? 'Mã số sinh viên đã được dùng.' : 'Mã cán bộ đã được dùng.',
        })
      } else if (errCode === 'STAFF_PROFILE_ALREADY_EXISTS') {
        if (forFanpageRegistration) {
          setApiError(
            'Tài khoản đã có hồ sơ quản trị fanpage. Vui lòng quay lại trang đăng ký để kiểm tra lại.'
          )
        } else {
          updateUser({ isProfileComplete: true })
          navigate(redirect, { replace: true })
        }
      } else if (Object.keys(fieldErrors).length > 0) {
        Object.entries(fieldErrors).forEach(([field, message]) => {
          setError(field as keyof StaffProfileInput, { type: 'manual', message })
        })
      } else {
        setApiError(
          resolveApiErrorMessage(
            err,
            'Không thể lưu hồ sơ cán bộ. Vui lòng kiểm tra lại các trường thông tin.'
          )
        )
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayoutWrapper
      title={forFanpageRegistration ? 'Bổ sung hồ sơ quản trị fanpage' : 'Hoàn thiện hồ sơ cán bộ'}
      cardMaxWidth="max-w-4xl"
      reserveLogoSpace
    >
      {(apiError || identityError) && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-destructive/10 p-3.5 text-sm text-destructive"
        >
          <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>{apiError || identityError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6" noValidate>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
          <section aria-labelledby="staff-personal-heading" className="flex min-w-0 flex-col gap-5">
            <h2 id="staff-personal-heading" className="text-sm font-semibold">
              Thông tin cá nhân
            </h2>

            <div className="flex flex-col gap-2">
              <Label htmlFor="staff-full-name">
                Họ và tên <span className="text-destructive">*</span>
              </Label>
              <Input
                id="staff-full-name"
                autoComplete="name"
                placeholder="Ví dụ: Nguyễn Minh Anh"
                required
                {...register('fullName')}
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? 'staff-full-name-error' : undefined}
                className={cn(controlClass, errors.fullName && invalidClass)}
              />
              {errors.fullName && (
                <p id="staff-full-name-error" role="alert" className="text-xs text-destructive">
                  {errors.fullName.message}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="staff-id">
                {studentAccount ? 'Mã số sinh viên' : 'Mã cán bộ'}{' '}
                <span className="text-destructive">*</span>
              </Label>
              {studentAccount ? (
                <>
                  <Input type="hidden" {...register('staffId')} />
                  <Input
                    id="staff-id"
                    value={studentId ?? ''}
                    disabled
                    aria-invalid={Boolean(errors.staffId)}
                    aria-describedby={errors.staffId ? 'staff-id-error' : undefined}
                    className={cn(controlClass, lockedControlClass, errors.staffId && invalidClass)}
                  />
                </>
              ) : (
                <Input
                  id="staff-id"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={20}
                  readOnly={isCheckingProfile}
                  placeholder="Ví dụ: CB02934"
                  required
                  {...register('staffId')}
                  aria-invalid={Boolean(errors.staffId)}
                  aria-describedby={
                    errors.staffId ? 'staff-id-error' : initialStaffId ? 'staff-id-hint' : undefined
                  }
                  className={cn(controlClass, errors.staffId && invalidClass)}
                />
              )}
              {errors.staffId && (
                <p id="staff-id-error" role="alert" className="text-xs text-destructive">
                  {errors.staffId.message}
                </p>
              )}
              {!errors.staffId && !studentAccount && initialStaffId && (
                <p id="staff-id-hint" className="text-xs text-muted-foreground">
                  Điền sẵn từ email trường.
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="staff-email">Email trường</Label>
              <Input type="hidden" {...register('workEmail')} />
              <Input
                id="staff-email"
                type="email"
                value={defaultEmail}
                disabled
                aria-invalid={Boolean(errors.workEmail)}
                aria-describedby={errors.workEmail ? 'staff-email-error' : undefined}
                className={cn(controlClass, lockedControlClass)}
              />
              {errors.workEmail && (
                <p id="staff-email-error" role="alert" className="text-xs text-destructive">
                  {errors.workEmail.message}
                </p>
              )}
            </div>
          </section>

          <section aria-labelledby="staff-work-heading" className="flex min-w-0 flex-col gap-5">
            <h2 id="staff-work-heading" className="text-sm font-semibold">
              Thông tin công tác
            </h2>
            <div className="flex flex-col gap-2">
              <Label htmlFor="staff-department">
                {studentAccount ? 'CLB / Đội / Nhóm hoặc đơn vị' : 'Đơn vị / Khoa / Phòng ban'}{' '}
                <span className="text-destructive">*</span>
              </Label>
              {studentAccount ? (
                <Input
                  id="staff-department"
                  placeholder="Ví dụ: CLB Sáng tạo Trẻ CTU"
                  maxLength={255}
                  required
                  {...register('department')}
                  aria-invalid={Boolean(errors.department)}
                  aria-describedby={errors.department ? 'staff-department-error' : undefined}
                  className={cn(controlClass, errors.department && invalidClass)}
                />
              ) : (
                <Select
                  value={departmentValue || ''}
                  onValueChange={(value) => setValue('department', value, { shouldValidate: true })}
                  required
                >
                  <SelectTrigger
                    id="staff-department"
                    aria-invalid={Boolean(errors.department)}
                    aria-describedby={errors.department ? 'staff-department-error' : undefined}
                    className={cn(controlClass, errors.department && invalidClass)}
                  >
                    <SelectValue placeholder="Chọn đơn vị / khoa / phòng ban" />
                  </SelectTrigger>
                  <SelectContent>
                    {CTU_DEPARTMENTS.map((department) => (
                      <SelectItem key={department} value={department}>
                        {department}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {errors.department && (
                <p id="staff-department-error" role="alert" className="text-xs text-destructive">
                  {errors.department.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="staff-position">
                Chức vụ <span className="text-destructive">*</span>
              </Label>
              <PositionCombobox
                id="staff-position"
                value={positionValue || ''}
                onChange={(value) => setValue('position', value, { shouldValidate: true })}
                error={Boolean(errors.position)}
                describedBy={errors.position ? 'staff-position-error' : undefined}
              />
              {errors.position && (
                <p id="staff-position-error" role="alert" className="text-xs text-destructive">
                  {errors.position.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="staff-phone">
                Số điện thoại công việc <span className="text-destructive">*</span>
              </Label>
              <Input
                id="staff-phone"
                type="tel"
                autoComplete="tel"
                placeholder="Ví dụ: 0912345678"
                required
                {...register('phoneNumber')}
                aria-invalid={Boolean(errors.phoneNumber)}
                aria-describedby={errors.phoneNumber ? 'staff-phone-error' : undefined}
                className={cn(controlClass, errors.phoneNumber && invalidClass)}
              />
              {errors.phoneNumber && (
                <p id="staff-phone-error" role="alert" className="text-xs text-destructive">
                  {errors.phoneNumber.message}
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-start gap-2.5">
            <Input
              id="staff-terms"
              type="checkbox"
              required
              {...register('termsAccepted')}
              aria-invalid={Boolean(errors.termsAccepted)}
              aria-describedby={errors.termsAccepted ? 'staff-terms-error' : undefined}
              className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer p-0 accent-primary"
            />
            <Label htmlFor="staff-terms" className="cursor-pointer text-sm font-normal leading-5">
              {forFanpageRegistration
                ? 'Tôi xác nhận thông tin trên là chính xác và đồng ý với điều khoản quản trị fanpage.'
                : 'Tôi xác nhận thông tin trên là chính xác và đồng ý với điều khoản sử dụng dành cho cán bộ.'}
            </Label>
          </div>
          {errors.termsAccepted && (
            <p id="staff-terms-error" role="alert" className="text-xs text-destructive">
              {errors.termsAccepted.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row-reverse">
          <Button
            type="submit"
            disabled={isSubmitting || !canSubmit}
            className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90 sm:w-auto"
          >
            {isSubmitting && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
            {isSubmitting ? 'Đang lưu…' : 'Lưu hồ sơ'}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() =>
              forFanpageRegistration ? navigate(redirect, { replace: true }) : navigate(-1)
            }
            className="w-full sm:w-auto"
          >
            Quay lại
          </Button>
        </div>
      </form>
    </AuthLayoutWrapper>
  )
}
