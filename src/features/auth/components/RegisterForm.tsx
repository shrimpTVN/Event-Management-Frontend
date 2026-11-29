import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Mail, Lock, Loader2, AlertCircle, User as UserIcon } from 'lucide-react'
import { registerSchema, type RegisterInput } from '../types/auth.schemas'
import { authService } from '../services/authService'
import { useAuthStore } from '../store/authStore'
import { getLoginDestination } from '../utils/authUtils'
import { clearRegisteredQueryCache } from '@/shared/services/authRefresh'
import { isMockMode } from '@/shared/utils/env'
import {
  extractApiFieldErrors,
  getApiErrorCode,
  resolveApiErrorMessage,
} from '@/shared/utils/apiError'
import { AuthLayoutWrapper } from './AuthLayoutWrapper'
import { GoogleAuthButton } from './GoogleAuthButton'
import { AuthField } from './AuthField'
import { Button } from '@/components/ui/button'

function restoredRegistration(): RegisterInput {
  const empty = { fullName: '', email: '', password: '', confirmPassword: '' }
  try {
    const pending = JSON.parse(sessionStorage.getItem('pending_registration') || 'null')
    if (!pending || typeof pending !== 'object') return empty
    const result = registerSchema.safeParse({ ...pending, confirmPassword: pending.password })
    return result.success ? result.data : empty
  } catch {
    return empty
  }
}

export const RegisterForm: React.FC = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { setAuth } = useAuthStore()
  const [apiError, setApiError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [initialValues] = useState(restoredRegistration)

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: initialValues,
  })

  const onSubmit = async (data: RegisterInput) => {
    if (isSubmitting) return
    try {
      setIsSubmitting(true)
      setApiError(null)
      clearErrors()

      const normalizedEmail = data.email.trim().toLowerCase()
      const parts = data.fullName.trim().split(/\s+/)
      const lastName = parts.length > 1 ? parts[0] : 'Sinh viên'
      const firstName = parts.length > 1 ? parts.slice(1).join(' ') : parts[0] || 'CTU'

      sessionStorage.setItem(
        'pending_registration',
        JSON.stringify({
          email: normalizedEmail,
          password: data.password,
          fullName: data.fullName,
          firstName,
          lastName,
        })
      )
      await authService.sendOtp(normalizedEmail)

      // Direct user to OTP Verification Step (Figma 968:5594)
      navigate(`/verify-otp?email=${encodeURIComponent(normalizedEmail)}`)
    } catch (err: any) {
      const code = getApiErrorCode(err)
      const { fields: fieldErrors } = extractApiFieldErrors(err, {
        allowedFields: ['fullName', 'email', 'password', 'confirmPassword'],
      })

      if (code === 'AUTH.003' || code === 'AUTH.015' || code === '006') {
        setError('email', {
          type: 'manual',
          message:
            'Email này đã được đăng ký trong hệ thống. Vui lòng đăng nhập hoặc sử dụng email khác.',
        })
      } else if (Object.keys(fieldErrors).length > 0) {
        Object.entries(fieldErrors).forEach(([field, message]) => {
          setError(field as keyof RegisterInput, { type: 'manual', message })
        })
      } else {
        setApiError(
          resolveApiErrorMessage(err, 'Đăng ký không thành công. Vui lòng kiểm tra lại thông tin.')
        )
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleGoogleSuccess = async (credentialResponse: { credential?: string }) => {
    if (isSubmitting) return
    try {
      setIsSubmitting(true)
      setApiError(null)
      const idToken = credentialResponse?.credential
      const redirectParam = searchParams.get('redirect')

      if (!idToken || (!isMockMode() && idToken.startsWith('mock-google-token-'))) {
        setApiError('Không nhận được thông tin xác thực từ Google. Vui lòng thử lại.')
        return
      }
      const res = await authService.exchangeGoogleToken({ idToken })
      sessionStorage.removeItem('pending_registration')
      clearRegisteredQueryCache()
      setAuth(res.user, res.tokens?.accessToken || null)
      navigate(getLoginDestination(res.user, redirectParam), { replace: true })
    } catch (err: unknown) {
      if (import.meta.env.DEV) console.error('Google sign-up exchange error:', err)
      setApiError(
        resolveApiErrorMessage(err, 'Đăng ký bằng Google không thành công. Vui lòng thử lại.')
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayoutWrapper
      title="Đăng ký"
      subtitle="Tạo tài khoản bằng email của trường."
      contentMaxWidth="max-w-[400px]"
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-4 [@media(max-height:700px)]:gap-3"
        noValidate
      >
        {apiError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{apiError}</span>
          </div>
        )}

        <AuthField
          id="register-name"
          label="Họ và tên"
          icon={UserIcon}
          autoComplete="name"
          enterKeyHint="next"

          error={errors.fullName?.message}
          disabled={isSubmitting}
          {...register('fullName')}
        />

        <AuthField
          id="register-email"
          label="Email"
          type="email"
          icon={Mail}
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="email"
          enterKeyHint="next"

          hint="Sử dụng email @student.ctu.edu.vn hoặc @ctu.edu.vn."
          error={errors.email?.message}
          disabled={isSubmitting}
          {...register('email', {
            onChange: () => {
              if (errors.email) clearErrors('email')
              if (apiError) setApiError(null)
            },
          })}
        />
        <AuthField
          id="register-password"
          label="Mật khẩu"
          type="password"
          icon={Lock}
          autoComplete="new-password"
          enterKeyHint="next"

          hint="Ít nhất 6 ký tự."
          error={errors.password?.message}
          disabled={isSubmitting}
          {...register('password', {
            onChange: () => {
              if (errors.password) clearErrors('password')
              if (apiError) setApiError(null)
            },
          })}
        />
        <AuthField
          id="register-confirm-password"
          label="Nhập lại mật khẩu"
          type="password"
          icon={Lock}
          autoComplete="new-password"
          enterKeyHint="go"

          error={errors.confirmPassword?.message}
          disabled={isSubmitting}
          {...register('confirmPassword')}
        />
        {/* Full-width Register Button */}
        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-10 mt-1 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Đang gửi mã...</span>
            </>
          ) : (
            'Tiếp tục'
          )}
        </Button>
      </form>

      {/* Divider: Hoặc */}
      <div className="relative my-2">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-[#E5E7EB] dark:border-border" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-white dark:bg-card px-3 text-muted-foreground font-medium">hoặc</span>
        </div>
      </div>

      {/* Full-width Register with Google Button */}
      <GoogleAuthButton
        text="Tiếp tục với Google"
        onSuccess={handleGoogleSuccess}
        onError={() => {
          if (import.meta.env.DEV) console.error('Google Auth SDK failed to complete sign-up')
          setApiError('Đăng ký bằng Google không thành công. Vui lòng thử lại.')
        }}
        disabled={isSubmitting}
      />

      {/* Switch Link: Đã có tài khoản? Đăng nhập */}
      <div className="pt-2 text-center text-sm leading-relaxed text-muted-foreground">
        Đã có tài khoản?{' '}
        <Link
          to="/login"
          className="font-medium text-primary hover:text-primary/80 transition-colors underline underline-offset-4"
        >
          Đăng nhập
        </Link>
      </div>
    </AuthLayoutWrapper>
  )
}
