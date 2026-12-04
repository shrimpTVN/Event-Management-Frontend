import { EducationFields } from '@/shared/components/EducationFields'
import React, { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/shared'
import { readStudentProfile } from '../utils/studentProfileContract'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, AlertCircle } from 'lucide-react'
import { studentProfileSchema, type StudentProfileInput } from '../types/auth.schemas'
import { authService } from '../services/authService'
import { useAuthStore } from '../store/authStore'
import { sanitizeRedirectPath } from '../utils/authUtils'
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

import { CTU_ACADEMIC_YEARS, extractStudentIdFromEmail } from '../utils/studentProfileUtils'

export const StudentProfileForm: React.FC = () => {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user, updateUser } = useAuthStore()

  const pendingRaw =
    typeof window !== 'undefined' ? sessionStorage.getItem('pending_registration') : null
  const pending = pendingRaw ? JSON.parse(pendingRaw) : null

  const defaultEmail = searchParams.get('email') || user?.email || pending?.email || ''
  const initialStudentId = extractStudentIdFromEmail(defaultEmail)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isDirty },
  } = useForm<StudentProfileInput>({
    resolver: zodResolver(studentProfileSchema),
    defaultValues: {
      fullName:
        user?.name && user.name !== 'Người dùng CTU' && user.name !== 'Sinh viên CTU'
          ? user.name
          : pending?.fullName || '',
      studentId: initialStudentId,
      email: defaultEmail,
      faculty: '',
      major: '',
      academicYear: '',
    },
  })

  const { data: savedProfile } = useQuery({
    queryKey: ['student-profile-onboarding', user?.id ?? null],
    queryFn: async () => {
      const res: any = await apiClient.get('/users/me/profile')
      return readStudentProfile(res?.data ?? res)
    },
    enabled: Boolean(user?.id),
    retry: false,
  })
  useEffect(() => {
    if (savedProfile?.studentId) setValue('studentId', savedProfile.studentId)
    if (!savedProfile || isDirty) return
    if (savedProfile.schoolId) setValue('faculty', String(savedProfile.schoolId))
    if (savedProfile.majorId) setValue('major', String(savedProfile.majorId))
    const cohort = CTU_ACADEMIC_YEARS.find((label) => Number(label.match(/\d+/)?.[0]) === Number(savedProfile.kNumber))
    if (cohort) setValue('academicYear', cohort)
    if (user?.gender === 'MALE' || user?.gender === 'FEMALE') setValue('gender', user.gender)
  }, [savedProfile, isDirty, setValue, user?.gender])

  // Theo dõi email và đồng bộ tự động MSSV khi email được cập nhật
  useEffect(() => {
    if (defaultEmail) {
      setValue('email', defaultEmail)
      const sid = extractStudentIdFromEmail(defaultEmail)
      if (sid && !savedProfile?.studentId) {
        setValue('studentId', sid)
      }
    }
  }, [defaultEmail, savedProfile?.studentId, setValue])

  const currentGender = watch('gender')
  const facultyValue = watch('faculty')
  const academicYearValue = watch('academicYear')

  const handleSkip = () => {
    const redirectUrl = sanitizeRedirectPath(searchParams.get('redirect'), '/')
    navigate(redirectUrl, { replace: true })
  }

  const onSubmit = async (data: StudentProfileInput) => {
    if (isSubmitting) return
    try {
      setIsSubmitting(true)
      setApiError(null)
      const updatedUser = await authService.completeStudentProfile({
        ...data,
        schoolId: Number(data.faculty),
        majorId: Number(data.major),
      })
      updateUser(updatedUser)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['profile'] }),
        queryClient.invalidateQueries({ queryKey: ['student', 'profile'] }),
        queryClient.invalidateQueries({ queryKey: ['events', 'recommendations'] }),
      ])
      navigate(sanitizeRedirectPath(searchParams.get('redirect'), '/'), { replace: true })
    } catch (err: any) {
      const errCode = getApiErrorCode(err)
      const { fields: fieldErrors } = extractApiFieldErrors(err, {
        allowedFields: [
          'fullName',
          'firstName',
          'lastName',
          'studentId',
          'gender',
          'faculty',
          'major',
          'schoolId',
          'majorId',
          'academicYear',
          'kNumber',
          'avatarUrl',
        ],
        aliases: {
          schoolId: 'faculty',
          majorId: 'major',
          firstName: 'fullName',
          lastName: 'fullName',
          kNumber: 'academicYear',
        },
      })

      if (errCode === 'STUDENT.002' || errCode === '006') {
        setApiError(
          'Mã số sinh viên (MSSV) này đã tồn tại trong hệ thống. Vui lòng chỉnh sửa lại mã số sinh viên bên dưới và bấm Lưu lại.'
        )
        setError('studentId', {
          type: 'manual',
          message: 'Mã số sinh viên này đã tồn tại trên hệ thống. Vui lòng kiểm tra lại.',
        })
      } else if (errCode === 'STUDENT.003') {
        setApiError('Tài khoản này đã được liên kết với một hồ sơ sinh viên khác.')
      } else if (Object.keys(fieldErrors).length > 0) {
        Object.entries(fieldErrors).forEach(([field, message]) => {
          setError(field as keyof StudentProfileInput, { type: 'manual', message })
        })
      } else {
        setApiError(
          resolveApiErrorMessage(
            err,
            'Không thể lưu hồ sơ sinh viên. Vui lòng kiểm tra lại các trường thông tin.'
          )
        )
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const controlClass = 'h-11 text-base sm:text-sm'
  const invalidClass = 'border-destructive focus:border-destructive focus:ring-destructive/20'

  return (
    <AuthLayoutWrapper title="Hoàn thiện hồ sơ sinh viên" cardMaxWidth="max-w-4xl" reserveLogoSpace>
      {apiError && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-destructive/10 p-3.5 text-sm text-destructive"
        >
          <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>{apiError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6" noValidate>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
          <section
            aria-labelledby="student-personal-heading"
            className="flex min-w-0 flex-col gap-5"
          >
            <h2 id="student-personal-heading" className="text-sm font-semibold">
              Thông tin cá nhân
            </h2>

            <div className="flex flex-col gap-2">
              <Label htmlFor="student-full-name">
                Họ và tên <span className="text-destructive">*</span>
              </Label>
              <Input
                id="student-full-name"
                autoComplete="name"
                required
                {...register('fullName')}
                placeholder="Ví dụ: Nguyễn Văn A"
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? 'student-full-name-error' : undefined}
                className={cn(controlClass, errors.fullName && invalidClass)}
              />
              {errors.fullName && (
                <p id="student-full-name-error" role="alert" className="text-xs text-destructive">
                  {errors.fullName.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="student-id">
                Mã số sinh viên <span className="text-destructive">*</span>
              </Label>
              <Input
                id="student-id"
                readOnly={Boolean(savedProfile?.studentId)}
                autoCapitalize="characters"
                spellCheck={false}
                required
                {...register('studentId')}
                placeholder="Ví dụ: B2303827"
                aria-invalid={Boolean(errors.studentId)}
                aria-describedby={
                  errors.studentId || initialStudentId ? 'student-id-description' : undefined
                }
                className={cn(controlClass, errors.studentId && invalidClass)}
              />
              {errors.studentId ? (
                <p id="student-id-description" role="alert" className="text-xs text-destructive">
                  {errors.studentId.message}
                </p>
              ) : (
                initialStudentId && (
                  <p id="student-id-description" className="text-xs text-muted-foreground">
                    Điền sẵn từ email sinh viên.
                  </p>
                )
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="student-gender">
                Giới tính <span className="text-destructive">*</span>
              </Label>
              <Select
                value={currentGender ?? ''}
                onValueChange={(value) => {
                  if (value === 'MALE' || value === 'FEMALE') {
                    setValue('gender', value, { shouldValidate: true })
                  }
                }}
                required
              >
                <SelectTrigger
                  id="student-gender"
                  aria-invalid={Boolean(errors.gender)}
                  aria-describedby={errors.gender ? 'student-gender-error' : undefined}
                  className={cn(controlClass, errors.gender && invalidClass)}
                >
                  <SelectValue placeholder="Chọn giới tính" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MALE">Nam</SelectItem>
                  <SelectItem value="FEMALE">Nữ</SelectItem>
                </SelectContent>
              </Select>
              {errors.gender && (
                <p id="student-gender-error" role="alert" className="text-xs text-destructive">
                  {errors.gender.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="student-email">Email sinh viên</Label>
              <Input
                id="student-email"
                type="email"
                {...register('email')}
                readOnly
                className={cn(controlClass, 'bg-muted/60 text-muted-foreground dark:bg-muted/60')}
              />
            </div>
          </section>

          <section
            aria-labelledby="student-education-heading"
            className="flex min-w-0 flex-col gap-5"
          >
            <h2 id="student-education-heading" className="text-sm font-semibold">
              Thông tin học tập
            </h2>

            <EducationFields
              className="flex flex-col gap-5"
              schoolId={Number(facultyValue) || undefined}
              majorId={Number(watch('major')) || undefined}
              schoolError={errors.faculty?.message}
              majorError={errors.major?.message}
              onSchoolChange={(school) => {
                setValue('faculty', String(school.id), { shouldValidate: true })
                setValue('major', '', { shouldValidate: false })
              }}
              onMajorChange={(major) =>
                setValue('major', String(major.id), { shouldValidate: true })
              }
            />

            <div className="flex flex-col gap-2">
              <Label htmlFor="student-academic-year">
                Khóa học <span className="text-destructive">*</span>
              </Label>
              <Select
                value={academicYearValue || ''}
                onValueChange={(value) => setValue('academicYear', value, { shouldValidate: true })}
                required
              >
                <SelectTrigger
                  id="student-academic-year"
                  aria-invalid={Boolean(errors.academicYear)}
                  aria-describedby={errors.academicYear ? 'student-academic-year-error' : undefined}
                  className={cn(controlClass, errors.academicYear && invalidClass)}
                >
                  <SelectValue placeholder="Chọn khóa học" />
                </SelectTrigger>
                <SelectContent>
                  {CTU_ACADEMIC_YEARS.map((year) => (
                    <SelectItem key={year} value={year}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.academicYear && (
                <p
                  id="student-academic-year-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {errors.academicYear.message}
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row-reverse">
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90 sm:w-auto"
          >
            {isSubmitting && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
            {isSubmitting ? 'Đang lưu…' : 'Lưu hồ sơ'}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={handleSkip}
            className="w-full sm:w-auto"
          >
            Cập nhật sau
          </Button>
        </div>
      </form>
    </AuthLayoutWrapper>
  )
}
