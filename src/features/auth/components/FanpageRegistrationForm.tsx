import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { AlertCircle, ArrowLeft, Camera, CheckCircle2, FileText } from 'lucide-react'
import { apiClient } from '@/shared'
import {
  extractApiFieldErrors,
  getApiErrorCode,
  resolveApiErrorMessage,
} from '@/shared/utils/apiError'
import { mediaService } from '@/shared/services/mediaService'
import { cn } from '@/shared/utils/cn'
import { authService } from '../services/authService'
import { useAuthStore } from '../store/authStore'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { AuthLayoutWrapper } from './AuthLayoutWrapper'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const UNIT_TYPES = [
  'Khoa / Viện đào tạo',
  'Câu lạc bộ / Đội / Nhóm',
  'Đoàn / Hội trực thuộc',
  'Phòng ban chức năng',
  'Trung tâm nghiên cứu / dịch vụ',
]

const MANAGING_FACULTIES = [
  'Trường Công nghệ Thông tin và Truyền thông',
  'Trường Bách Khoa',
  'Trường Kinh tế',
  'Trường Nông nghiệp',
  'Trường Sư phạm',
  'Khoa Khoa học Tự nhiên',
  'Khoa Môi trường và Tài nguyên Thiên nhiên',
  'Phòng Công tác Sinh viên (CTSV)',
  'Đoàn Thanh niên - Hội Sinh viên CTU',
  'Trường Đại học Cần Thơ',
]

type Draft = {
  name: string
  orgType: string
  orgName: string
  parentOrg: string
  description: string
  helpContact: string
  helpPhone: string
  logo: File | null
  evidence: File | null
  avatarUrl: string
  evidenceUrl: string
}

type Field = Exclude<keyof Draft, 'avatarUrl' | 'evidenceUrl'>
type Errors = Partial<Record<Field, string>>
type ProfilePrompt = 'student' | 'representative'
type TextField = Exclude<Field, 'logo' | 'evidence'>

const logoTypes = ['image/png', 'image/jpeg', 'image/webp']
const evidenceTypes = [...logoTypes, 'application/pdf']
const errorStyle =
  'aria-[invalid=true]:border-destructive aria-[invalid=true]:focus:ring-destructive/20'
const fieldStyle = 'h-11 bg-background text-base focus:border-primary sm:text-sm'
const textareaStyle = 'bg-background text-base focus:border-primary sm:text-sm'
const primaryButtonStyle = 'bg-primary text-primary-foreground hover:bg-primary/90'
const fileRules = {
  logo: { types: logoTypes, limit: 5, message: 'Logo phải là PNG, JPG hoặc WEBP, tối đa 5 MB.' },
  evidence: {
    types: evidenceTypes,
    limit: 10,
    message: 'Minh chứng phải là PDF, JPG, PNG hoặc WEBP, tối đa 10 MB.',
  },
}

// Keep File objects for the in-app trip to the profile form and back.
let profileHandoff: { owner: string | undefined; draft: Draft } | undefined

function FormField({
  field,
  label,
  error,
  required,
  className,
  children,
}: {
  field: Field
  label: string
  error?: string
  required?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <Label htmlFor={field}>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      {children}
      {error && (
        <p id={field + '-error'} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

export const FanpageRegistrationForm: React.FC = () => {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const owner = user?.id
  const [restoredDraft] = useState(() =>
    profileHandoff?.owner === owner ? profileHandoff?.draft : undefined
  )
  const [draft, setDraft] = useState<Draft>(
    () =>
      restoredDraft ?? {
        name: '',
        orgType: '',
        orgName: '',
        parentOrg: '',
        description: '',
        helpContact: user?.email ?? '',
        helpPhone: '',
        logo: null,
        evidence: null,
        avatarUrl: '',
        evidenceUrl: '',
      }
  )
  const [avatarPreview, setAvatarPreview] = useState('')
  const [profilePrompt, setProfilePrompt] = useState<ProfilePrompt | null>(null)
  const [errors, setErrors] = useState<Errors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [leaveOpen, setLeaveOpen] = useState(false)
  const noticeRef = useRef<HTMLDivElement>(null)
  const backButtonRef = useRef<HTMLButtonElement>(null)
  const logoRef = useRef<HTMLInputElement>(null)
  const evidenceRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    profileHandoff = undefined
  }, [])

  useEffect(() => {
    if (!draft.logo) {
      setAvatarPreview('')
      return
    }
    const url = URL.createObjectURL(draft.logo)
    setAvatarPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [draft.logo])

  useEffect(() => {
    let active = true
    authService
      .getFanpageRegistrationEligibility()
      .then((eligibility) => {
        if (active && eligibility.status === 'PROFILE_REQUIRED') setProfilePrompt('representative')
      })
      .catch(() => {
        // The registration endpoint also checks eligibility.
      })
    return () => {
      active = false
    }
  }, [])

  const clearError = (field: Field) =>
    setErrors((previous) => (previous[field] ? { ...previous, [field]: undefined } : previous))

  const updateText = (field: TextField, value: string) => {
    setDraft((previous) => ({ ...previous, [field]: value }))
    clearError(field)
  }

  const updateFile = (field: 'logo' | 'evidence', file: File | null) => {
    const rule = fileRules[field]
    if (file && (!rule.types.includes(file.type) || file.size > rule.limit * 1024 * 1024)) {
      setErrors((previous) => ({ ...previous, [field]: rule.message }))
      return
    }
    const urlField = field === 'logo' ? 'avatarUrl' : 'evidenceUrl'
    setDraft((previous) => ({ ...previous, [field]: file, [urlField]: '' }))
    clearError(field)
  }

  const handleFileChange = (
    field: 'logo' | 'evidence',
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.currentTarget.files?.[0]
    if (file) updateFile(field, file)
    event.currentTarget.value = ''
  }

  const fieldProps = (field: Field, hintId?: string) => ({
    id: field,
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby':
      [hintId, errors[field] && field + '-error'].filter(Boolean).join(' ') || undefined,
    className: cn(
      field === 'description'
        ? textareaStyle
        : field !== 'logo' && field !== 'evidence' && fieldStyle,
      errorStyle
    ),
  })

  const hasDraft =
    Boolean(draft.logo || draft.evidence) ||
    draft.helpContact.trim() !== (user?.email ?? '').trim() ||
    [
      draft.name,
      draft.orgType,
      draft.orgName,
      draft.parentOrg,
      draft.description,
      draft.helpPhone,
    ].some((value) => value.trim())

  const openProfile = () => {
    if (hasDraft) profileHandoff = { owner, draft }
    navigate(
      profilePrompt === 'student'
        ? '/onboarding/student?redirect=/register/fanpage'
        : '/register/fanpage/profile'
    )
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitting) return
    if (profilePrompt) {
      noticeRef.current?.focus()
      return
    }
    setSubmitError(null)

    const nextErrors: Errors = {}
    if (!draft.name.trim()) nextErrors.name = 'Nhập tên fanpage.'
    if (!draft.logo) nextErrors.logo = 'Chọn logo fanpage.'
    if (!draft.orgType) nextErrors.orgType = 'Chọn loại hình tổ chức.'
    if (!draft.orgName.trim()) nextErrors.orgName = 'Nhập tên đơn vị trực tiếp.'
    if (!draft.parentOrg) nextErrors.parentOrg = 'Chọn đơn vị chủ quản.'
    if (!draft.description.trim()) nextErrors.description = 'Nhập mô tả hoạt động.'
    if (draft.helpContact.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.helpContact.trim()))
      nextErrors.helpContact = 'Nhập email hợp lệ.'
    if (!draft.evidence) nextErrors.evidence = 'Chọn tệp minh chứng.'
    setErrors(nextErrors)
    const firstError = Object.keys(nextErrors)[0]
    if (firstError) {
      event.currentTarget.querySelector<HTMLElement>('#' + firstError)?.focus()
      return
    }

    const { logo, evidence } = draft
    if (!logo || !evidence) return
    setIsSubmitting(true)
    let uploading: 'logo' | 'evidence' | null = 'logo'
    try {
      const avatarUrl = draft.avatarUrl || (await mediaService.uploadImage(logo, 'FANPAGE'))
      if (!avatarUrl) throw new Error('Chưa tải được logo. Vui lòng thử lại.')
      setDraft((previous) => ({ ...previous, avatarUrl }))

      uploading = 'evidence'
      const evidenceUrl =
        draft.evidenceUrl || (await mediaService.uploadImage(evidence, 'EVIDENCE'))
      if (!evidenceUrl) throw new Error('Chưa tải được minh chứng. Vui lòng thử lại.')
      setDraft((previous) => ({ ...previous, evidenceUrl }))

      uploading = null
      await apiClient.post('/fanpages/fanpage-admin/register', {
        name: draft.name.trim(),
        description: draft.description.trim(),
        avatarUrl,
        evidenceUrl,
        orgType: draft.orgType,
        orgName: draft.orgName.trim(),
        parentOrg: draft.parentOrg,
        helpContact: draft.helpContact.trim() || user?.email || undefined,
        helpPhone: draft.helpPhone.trim() || undefined,
      })
      setIsSuccess(true)
    } catch (error) {
      const code = getApiErrorCode(error)
      if (uploading) {
        const field = uploading
        setErrors((previous) => ({
          ...previous,
          [field]: resolveApiErrorMessage(
            error,
            field === 'logo' ? 'Không tải được logo.' : 'Không tải được minh chứng.'
          ),
        }))
      } else if (code === 'USER.001') {
        setProfilePrompt('student')
      } else if (code === 'USER.002' || code === 'FANPAGE_ADMIN_PROFILE_REQUIRED') {
        setProfilePrompt('representative')
      } else {
        const { fields } = extractApiFieldErrors(error, {
          allowedFields: [
            'name',
            'description',
            'orgType',
            'orgName',
            'parentOrg',
            'helpContact',
            'helpPhone',
            'logo',
            'evidence',
          ],
          aliases: { avatarUrl: 'logo', evidenceUrl: 'evidence' },
        })
        if (Object.keys(fields).length) setErrors(fields)
        else
          setSubmitError(
            resolveApiErrorMessage(error, 'Không gửi được yêu cầu đăng ký. Vui lòng thử lại.')
          )
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const backToList = () => navigate('/staff/fanpages')

  if (isSuccess) {
    return (
      <AuthLayoutWrapper title="Đã gửi yêu cầu đăng ký" centerText reserveLogoSpace>
        <div className="flex flex-col items-center gap-4 text-center">
          <CheckCircle2
            aria-hidden="true"
            className="h-10 w-10 text-emerald-600 dark:text-emerald-400"
          />
          <p className="text-sm text-muted-foreground">
            Ban quản trị đã nhận hồ sơ của{' '}
            <strong className="text-foreground">{draft.name.trim()}</strong>.
          </p>
          <span className="rounded-md bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
            Chờ duyệt
          </span>
          <Button type="button" onClick={backToList} className={primaryButtonStyle}>
            Về fanpage của bạn
          </Button>
        </div>
      </AuthLayoutWrapper>
    )
  }

  return (
    <AuthLayoutWrapper
      title="Đăng ký fanpage"
      cardMaxWidth="max-w-5xl"
      reserveLogoSpace
      beforeCard={
        <Button
          ref={backButtonRef}
          variant="ghost"
          type="button"
          disabled={isSubmitting}
          onClick={() => (hasDraft ? setLeaveOpen(true) : backToList())}
          className="self-start gap-2 px-2 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Fanpage của bạn
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        {user && (
          <div className="flex items-center gap-3 border-b border-border pb-4">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt=""
                className="h-9 w-9 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
              >
                {user.name.slice(0, 2).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </div>
          </div>
        )}

        {restoredDraft && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-lg bg-primary/5 px-3 py-2.5 text-sm text-primary"
          >
            <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            Đã khôi phục bản nháp fanpage.
          </p>
        )}

        {profilePrompt && (
          <div
            ref={noticeRef}
            tabIndex={-1}
            aria-labelledby="fanpage-profile-notice"
            className="flex flex-col gap-4 rounded-lg border border-amber-300/60 bg-amber-50 p-4 focus:outline-none focus:ring-2 focus:ring-amber-500/60 dark:border-amber-700/50 dark:bg-amber-950/30 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
                aria-hidden="true"
              />
              <div role="status" className="flex flex-col gap-1">
                <h2 id="fanpage-profile-notice" className="text-sm font-semibold">
                  {profilePrompt === 'student'
                    ? 'Cần hoàn thiện hồ sơ sinh viên'
                    : 'Cần bổ sung hồ sơ người đại diện'}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Bạn có thể điền thông tin fanpage ngay. Hãy bổ sung hồ sơ trước khi gửi yêu cầu.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={openProfile}
              className="shrink-0 self-start sm:self-center"
            >
              Bổ sung hồ sơ
            </Button>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate aria-busy={isSubmitting}>
          <fieldset disabled={isSubmitting} className="flex min-w-0 flex-col gap-6">
            <section className="flex flex-col gap-4" aria-labelledby="fanpage-information">
              <h2 id="fanpage-information" className="text-lg font-semibold tracking-tight">
                Thông tin fanpage
              </h2>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <FormField field="name" label="Tên fanpage" error={errors.name} required>
                  <Input
                    {...fieldProps('name', 'fanpage-name-hint')}
                    required
                    value={draft.name}
                    onChange={(event) => updateText('name', event.target.value)}
                  />
                  <p id="fanpage-name-hint" className="text-xs text-muted-foreground">
                    Tên hiển thị trên hệ thống. Ví dụ: CLB Sáng tạo Trẻ CTU.
                  </p>
                </FormField>

                <FormField
                  field="logo"
                  label="Logo fanpage"
                  error={errors.logo}
                  required
                  className="md:row-span-2"
                >
                  <div className="flex min-w-0 items-center gap-3 rounded-lg border border-border p-3">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-muted-foreground">
                      {avatarPreview ? (
                        <img
                          src={avatarPreview}
                          alt="Xem trước logo"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Camera className="h-5 w-5" aria-hidden="true" />
                      )}
                    </div>
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <Input
                        ref={logoRef}
                        id="logo-input"
                        type="file"
                        aria-label="Logo fanpage"
                        accept={logoTypes.join(',')}
                        onChange={(event) => handleFileChange('logo', event)}
                        className="hidden"
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          {...fieldProps('logo')}
                          className={cn('h-9 px-3 text-sm', errorStyle)}
                          onClick={() => logoRef.current?.click()}
                        >
                          {draft.logo ? 'Thay logo' : 'Chọn logo'}
                        </Button>
                        {draft.logo && (
                          <Button
                            type="button"
                            variant="ghost"
                            className="h-9 px-3 text-sm"
                            onClick={() => updateFile('logo', null)}
                          >
                            Xóa logo
                          </Button>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        PNG, JPG hoặc WEBP · Tối đa 5 MB
                      </p>
                    </div>
                  </div>
                </FormField>

                <FormField
                  field="orgType"
                  label="Loại hình tổ chức"
                  error={errors.orgType}
                  required
                >
                  <Select
                    value={draft.orgType}
                    onValueChange={(value) => updateText('orgType', value)}
                    disabled={isSubmitting}
                    required
                  >
                    <SelectTrigger {...fieldProps('orgType')}>
                      <SelectValue placeholder="Chọn loại hình" />
                    </SelectTrigger>
                    <SelectContent>
                      {UNIT_TYPES.map((value) => (
                        <SelectItem key={value} value={value}>
                          {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField
                  field="orgName"
                  label="Tên đơn vị trực tiếp"
                  error={errors.orgName}
                  required
                >
                  <Input
                    {...fieldProps('orgName', 'fanpage-organization-hint')}
                    required
                    value={draft.orgName}
                    onChange={(event) => updateText('orgName', event.target.value)}
                  />
                  <p id="fanpage-organization-hint" className="text-xs text-muted-foreground">
                    Đơn vị đứng tên đăng ký. Ví dụ: Ban chủ nhiệm CLB Sáng tạo Trẻ.
                  </p>
                </FormField>

                <FormField
                  field="parentOrg"
                  label="Đơn vị chủ quản"
                  error={errors.parentOrg}
                  required
                >
                  <Select
                    value={draft.parentOrg}
                    onValueChange={(value) => updateText('parentOrg', value)}
                    disabled={isSubmitting}
                    required
                  >
                    <SelectTrigger {...fieldProps('parentOrg')}>
                      <SelectValue placeholder="Chọn đơn vị chủ quản" />
                    </SelectTrigger>
                    <SelectContent>
                      {MANAGING_FACULTIES.map((value) => (
                        <SelectItem key={value} value={value}>
                          {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField
                  field="description"
                  label="Mô tả hoạt động"
                  error={errors.description}
                  required
                  className="md:col-span-2"
                >
                  <Textarea
                    {...fieldProps('description')}
                    required
                    rows={3}
                    maxLength={500}
                    value={draft.description}
                    onChange={(event) => updateText('description', event.target.value)}
                    placeholder="Mục đích và hoạt động chính của fanpage"
                  />
                  <p className="text-right text-xs text-muted-foreground">
                    {draft.description.length}/500 ký tự
                  </p>
                </FormField>
              </div>
            </section>

            <section
              className="flex flex-col gap-4 border-t border-border pt-6"
              aria-labelledby="fanpage-contact"
            >
              <h2 id="fanpage-contact" className="text-lg font-semibold tracking-tight">
                Liên hệ và minh chứng
              </h2>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <FormField field="helpContact" label="Email liên hệ" error={errors.helpContact}>
                  <Input
                    {...fieldProps('helpContact')}
                    type="email"
                    value={draft.helpContact}
                    onChange={(event) => updateText('helpContact', event.target.value)}
                    placeholder="Ví dụ: clb.sangtaotre@ctu.edu.vn"
                  />
                </FormField>
                <FormField field="helpPhone" label="Số điện thoại liên hệ" error={errors.helpPhone}>
                  <Input
                    {...fieldProps('helpPhone')}
                    type="tel"
                    value={draft.helpPhone}
                    onChange={(event) => updateText('helpPhone', event.target.value)}
                    placeholder="Ví dụ: 0912 345 678"
                  />
                </FormField>
                <FormField
                  field="evidence"
                  label="Minh chứng thành lập hoặc ủy quyền"
                  error={errors.evidence}
                  required
                  className="md:col-span-2"
                >
                  <div className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                      <div className="flex min-w-0 flex-col gap-1">
                        {draft.evidence && (
                          <p className="truncate text-sm font-medium">{draft.evidence.name}</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          Một tệp PDF, JPG, PNG hoặc WEBP · Tối đa 10 MB
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Input
                        ref={evidenceRef}
                        id="evidence-input"
                        type="file"
                        aria-label="Minh chứng thành lập"
                        accept={evidenceTypes.join(',')}
                        onChange={(event) => handleFileChange('evidence', event)}
                        className="hidden"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        {...fieldProps('evidence')}
                        className={cn('h-9 px-3 text-sm', errorStyle)}
                        onClick={() => evidenceRef.current?.click()}
                      >
                        {draft.evidence ? 'Thay tệp' : 'Chọn tệp minh chứng'}
                      </Button>
                      {draft.evidence && (
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-9 px-3 text-sm"
                          onClick={() => updateFile('evidence', null)}
                        >
                          Xóa tệp
                        </Button>
                      )}
                    </div>
                  </div>
                </FormField>
              </div>
            </section>

            {submitError && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
              >
                <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" /> {submitError}
              </p>
            )}
            <div className="flex flex-col border-t border-border pt-5 sm:flex-row sm:justify-end">
              <Button type="submit" disabled={isSubmitting} className={primaryButtonStyle}>
                {isSubmitting ? 'Đang gửi…' : 'Gửi yêu cầu đăng ký'}
              </Button>
            </div>
          </fieldset>
        </form>
      </div>
      <Dialog.Root open={leaveOpen} onOpenChange={setLeaveOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content
            className="fixed left-1/2 top-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-lg"
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              backButtonRef.current?.focus()
            }}
          >
            <div className="flex flex-col gap-2">
              <Dialog.Title className="font-k2d text-lg font-bold">Rời trang đăng ký?</Dialog.Title>
              <Dialog.Description className="text-sm text-muted-foreground">
                Thông tin đã nhập và tệp đã chọn sẽ mất nếu bạn rời trang.
              </Dialog.Description>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Dialog.Close asChild>
                <Button type="button" variant="outline">
                  Tiếp tục điền
                </Button>
              </Dialog.Close>
              <Button type="button" variant="destructive" onClick={backToList}>
                Rời trang
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </AuthLayoutWrapper>
  )
}
