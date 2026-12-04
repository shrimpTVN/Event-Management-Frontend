import { EducationFields } from '@/shared/components/EducationFields'
import React, { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ArrowRight, Loader2, AlertCircle } from 'lucide-react'
import { studentProfileSchema, type StudentProfileInput } from '../types/auth.schemas'
import { RoleEnum } from '../types/auth.types'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { CTU_ACADEMIC_YEARS, extractStudentIdFromEmail } from '../utils/studentProfileUtils'

export const StudentProfileForm: React.FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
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
    formState: { errors },
  } = useForm<StudentProfileInput>({
    resolver: zodResolver(studentProfileSchema),
    defaultValues: {
      fullName:
        user?.name && user.name !== 'Người dùng CTU' && user.name !== 'Sinh viên CTU'
          ? user.name
          : pending?.fullName || '',
      studentId: initialStudentId,
      gender: 'MALE',
      email: defaultEmail,
      faculty: '',
      major: '',
      className: '',
      academicYear: '',
    },
  })

  // Theo dõi email và đồng bộ tự động MSSV khi email được cập nhật
  useEffect(() => {
    if (defaultEmail) {
      setValue('email', defaultEmail)
      const sid = extractStudentIdFromEmail(defaultEmail)
      if (sid) {
        setValue('studentId', sid)
      }
    }
  }, [defaultEmail, setValue])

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
      updateUser({
        name: data.fullName || updatedUser.name,
        studentId: updatedUser.studentId || data.studentId.trim().toUpperCase(),
        avatarUrl: updatedUser.avatarUrl,
        role: updatedUser.role || RoleEnum.STUDENT,
        isProfileComplete: true,
      })
      void queryClient.invalidateQueries({ queryKey: ['profile', 'me'] })
      void queryClient.invalidateQueries({ queryKey: ['student', 'profile', 'me'] })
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
          'className',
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

  return (
    <div className="auth-layout notranslate relative min-h-screen w-full overflow-x-hidden bg-[#F0F2F5] dark:bg-background flex flex-col items-center justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-[1200px] w-full space-y-4 my-auto">
        {/* Top Back / Skip Navigation */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              const redirectUrl = sanitizeRedirectPath(searchParams.get('redirect'), '/')
              navigate(redirectUrl, { replace: true })
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#4B5563] dark:text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Về trang chủ</span>
          </button>

          <button
            type="button"
            onClick={handleSkip}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B4B8A] hover:text-[#1E40AF] dark:text-blue-400 hover:underline transition-colors cursor-pointer"
          >
            <span>Bỏ qua, cập nhật sau</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Main Card */}
        <div className="w-full bg-white dark:bg-card rounded-2xl border border-[#E5E7EB] dark:border-border p-6 sm:p-10 shadow-sm">
          {/* Header Title & Subtitle */}
          <div className="text-left pb-6 mb-6 border-b border-[#F3F4F6] dark:border-border">
            <h1 className="font-k2d font-bold text-2xl sm:text-3xl text-[#0B1626] dark:text-foreground tracking-tight">
              Hoàn thiện hồ sơ sinh viên
            </h1>
            <p className="font-sans text-sm text-[#4B5563] dark:text-muted-foreground mt-2 leading-relaxed">
              Vui lòng bổ sung các thông tin cần thiết để hoàn tất hồ sơ lần đầu đăng nhập. Sau khi
              lưu, bạn sẽ được chuyển tới website sự kiện của trường.
            </p>
          </div>

          {apiError && (
            <div className="mb-6 flex items-center gap-2.5 p-3.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{apiError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-8" noValidate>
            {/* 2-COLUMN LAYOUT MATCHING FIGMA FRAME 382:2283 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
              {/* CỘT 1: I. THÔNG TIN CÁ NHÂN */}
              <div className="space-y-5 text-left">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#0B1626] dark:text-foreground">
                  I. THÔNG TIN CÁ NHÂN
                </h2>

                {/* Họ và tên sinh viên */}
                <div className="space-y-1.5">
                  <Label className="block text-sm font-medium text-foreground">
                    Họ và tên sinh viên <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    type="text"
                    {...register('fullName')}
                    placeholder="Ví dụ: Nguyễn Văn A"
                    className={`h-11 ${
                      errors.fullName
                        ? 'border-destructive focus-visible:ring-destructive'
                        : 'border-[#D1D5DB] dark:border-border focus:border-primary'
                    }`}
                  />
                  {errors.fullName && (
                    <p className="text-xs text-destructive mt-1">{errors.fullName.message}</p>
                  )}
                </div>

                {/* Mã sinh viên (Tự động lấy từ email) */}
                <div className="space-y-1.5">
                  <Label className="block text-sm font-medium text-foreground">
                    Mã sinh viên <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    type="text"
                    {...register('studentId')}
                    placeholder="Ví dụ: B2303827"
                    className={`h-11 ${
                      errors.studentId
                        ? 'border-destructive focus-visible:ring-destructive'
                        : 'border-[#D1D5DB] dark:border-border focus:border-primary'
                    }`}
                  />
                  {errors.studentId ? (
                    <p className="text-xs text-destructive mt-1">{errors.studentId.message}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Tự động trích xuất từ email sinh viên
                    </p>
                  )}
                </div>

                {/* Giới tính */}
                <div className="space-y-1.5">
                  <Label className="block text-sm font-medium text-foreground">
                    Giới tính <span className="text-destructive">*</span>
                  </Label>
                  <div className="flex items-center gap-8 h-11 px-3.5 rounded-lg border border-[#D1D5DB] dark:border-border bg-white dark:bg-background">
                    <label className="flex items-center gap-2 cursor-pointer text-sm font-medium">
                      <input
                        type="radio"
                        value="MALE"
                        checked={currentGender === 'MALE'}
                        onChange={() => setValue('gender', 'MALE')}
                        className="text-primary focus:ring-primary h-4 w-4"
                      />
                      <span>Nam</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-sm font-medium">
                      <input
                        type="radio"
                        value="FEMALE"
                        checked={currentGender === 'FEMALE'}
                        onChange={() => setValue('gender', 'FEMALE')}
                        className="text-primary focus:ring-primary h-4 w-4"
                      />
                      <span>Nữ</span>
                    </label>
                  </div>
                  {errors.gender && (
                    <p className="text-xs text-destructive mt-1">{errors.gender.message}</p>
                  )}
                </div>

                {/* Email trường (Chỉ đọc) */}
                <div className="space-y-1.5">
                  <Label className="block text-sm font-medium text-foreground">
                    Email sinh viên
                  </Label>
                  <Input
                    type="email"
                    {...register('email')}
                    readOnly
                    disabled
                    className="h-11 border-border bg-muted/60 text-sm text-muted-foreground cursor-not-allowed opacity-90"
                  />
                  <p className="text-xs text-muted-foreground">
                    Trạng thái chỉ đọc. Thông tin này được đồng bộ từ tài khoản đăng nhập.
                  </p>
                </div>
              </div>

              {/* CỘT 2: II. THÔNG TIN HỌC TẬP */}
              <div className="space-y-5 text-left">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#0B1626] dark:text-foreground">
                  II. THÔNG TIN HỌC TẬP
                </h2>

                <EducationFields
                  className="flex flex-col gap-5"
                  schoolId={Number(facultyValue) || undefined}
                  majorId={Number(watch('major')) || undefined}
                  onSchoolChange={(school) => {
                    setValue('faculty', String(school.id), { shouldValidate: true })
                    setValue('major', '', { shouldValidate: false })
                  }}
                  onMajorChange={(major) =>
                    setValue('major', String(major.id), { shouldValidate: true })
                  }
                />
                {(errors.faculty || errors.major) && (
                  <p className="text-xs text-destructive">
                    Vui lòng chọn khoa/trường và ngành học.
                  </p>
                )}

                {/* Lớp học & Khóa học */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Lớp học */}
                  <div className="space-y-1.5">
                    <Label className="block text-sm font-medium text-foreground">
                      Lớp học <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      type="text"
                      {...register('className')}
                      placeholder="Ví dụ: DI2396A1"
                      className={`h-11 ${
                        errors.className
                          ? 'border-destructive focus-visible:ring-destructive'
                          : 'border-[#D1D5DB] dark:border-border focus:border-primary'
                      }`}
                    />
                    {errors.className && (
                      <p className="text-xs text-destructive mt-1">{errors.className.message}</p>
                    )}
                  </div>

                  {/* Khóa học (Radix Select) */}
                  <div className="space-y-1.5">
                    <Label className="block text-sm font-medium text-foreground">
                      Khóa học <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={academicYearValue || undefined}
                      onValueChange={(val) =>
                        setValue('academicYear', val, { shouldValidate: true })
                      }
                    >
                      <SelectTrigger
                        className={`h-11 w-full bg-white dark:bg-background ${errors.academicYear ? 'border-destructive' : 'border-[#D1D5DB] dark:border-border'}`}
                      >
                        <SelectValue placeholder="-- Chọn Khóa học --" />
                      </SelectTrigger>
                      <SelectContent>
                        {CTU_ACADEMIC_YEARS.map((y) => (
                          <SelectItem key={y} value={y}>
                            {y}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.academicYear && (
                      <p className="text-xs text-destructive mt-1">{errors.academicYear.message}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Actions Row */}
            <div className="pt-6 border-t border-[#E5E7EB] dark:border-border flex flex-col md:flex-row items-center justify-between gap-6">
              <p className="text-xs text-[#6B7280] dark:text-muted-foreground max-w-lg leading-relaxed text-left">
                Bạn có thể hoàn thiện ngay bây giờ hoặc cập nhật sau trong phần Hồ sơ sinh viên. Sau
                khi lưu, bạn sẽ được chuyển tới website sự kiện thông thường.
              </p>

              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto shrink-0 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSkip}
                  className="w-full sm:w-auto px-5 h-11 border-border text-foreground hover:bg-muted font-medium cursor-pointer"
                >
                  Bỏ qua, cập nhật sau
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto px-6 h-11 bg-[#1B4B8A] hover:bg-[#1E40AF] text-white flex items-center justify-center gap-2 shrink-0 shadow-sm font-medium cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Đang lưu...</span>
                    </>
                  ) : (
                    <>
                      <span>Lưu & Chuyển tới website sự kiện</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
