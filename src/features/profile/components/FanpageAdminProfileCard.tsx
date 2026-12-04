import React, { useId } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import { DatePicker } from '@/components/ui/date-picker'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { StudentProfile } from '../types/profile.types'

interface FanpageAdminProfileCardProps {
  profile: StudentProfile
  isEditing?: boolean
  formData?: StudentProfile | null
  onChange?: (fields: Partial<StudentProfile>) => void
}

function formatDisplayDate(value?: string): string {
  if (!value) return 'Chưa cập nhật'
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = parseISO(value)
    if (isValid(parsed)) return format(parsed, 'dd/MM/yyyy')
  }
  return value
}

export const FanpageAdminProfileCard: React.FC<FanpageAdminProfileCardProps> = ({
  profile,
  isEditing = false,
  formData,
  onChange,
}) => {
  const staffIdFieldId = useId()
  const orgNameId = useId()
  const titleId = useId()
  const dobId = useId()
  const phoneId = useId()

  return (
    <section
      aria-label="Hồ sơ Fanpage Admin"
      data-editing={isEditing}
      className="student-profile-section w-full max-w-[1112px] rounded-xl border border-border bg-white dark:bg-card p-6 sm:p-7 shadow-sm flex flex-col gap-5 transition-all"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-medium text-[#1B4B8A] dark:text-primary tracking-normal uppercase">
          HỒ SƠ FANPAGE ADMIN
        </h2>
        {isEditing && (
          <span className="whitespace-nowrap shrink-0 text-xs font-normal text-muted-foreground bg-muted/60 px-2.5 py-0.5 rounded-full">
            Đang chỉnh sửa
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor={isEditing ? staffIdFieldId : undefined}
            className="text-[13px] font-medium text-[#6B7280] dark:text-muted-foreground leading-5"
          >
            Mã cán bộ
          </Label>
          {isEditing ? (
            <Input
              id={staffIdFieldId}
              type="text"
              value={formData?.staffId ?? profile.staffId ?? ''}
              disabled
              className="bg-muted/50 text-muted-foreground select-none"
            />
          ) : (
            <span className="text-base font-normal text-[#111827] dark:text-foreground leading-6">
              {profile.staffId || 'Chưa cập nhật'}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor={isEditing ? orgNameId : undefined}
            className="text-[13px] font-medium text-[#6B7280] dark:text-muted-foreground leading-5"
          >
            Đơn vị công tác
          </Label>
          {isEditing ? (
            <Input
              id={orgNameId}
              type="text"
              value={formData?.orgName ?? profile.orgName ?? ''}
              disabled
              className="bg-muted/50 text-muted-foreground select-none"
            />
          ) : (
            <span className="text-base font-normal text-[#111827] dark:text-foreground leading-6">
              {profile.orgName || 'Chưa cập nhật'}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor={isEditing ? titleId : undefined}
            className="text-[13px] font-medium text-[#6B7280] dark:text-muted-foreground leading-5"
          >
            Chức vụ
          </Label>
          {isEditing ? (
            <Input
              id={titleId}
              type="text"
              maxLength={100}
              value={formData?.title ?? ''}
              onChange={(e) => onChange?.({ title: e.target.value })}
              placeholder="VD: Chủ nhiệm CLB, Bí thư Đoàn khoa..."
            />
          ) : (
            <span className="text-base font-normal text-[#111827] dark:text-foreground leading-6">
              {profile.title || 'Chưa cập nhật'}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor={isEditing ? dobId : undefined}
            className="text-[13px] font-medium text-[#6B7280] dark:text-muted-foreground leading-5"
          >
            Ngày sinh
          </Label>
          {isEditing ? (
            <DatePicker
              id={dobId}
              aria-label="Ngày sinh"
              value={formData?.dateOfBirth ?? ''}
              onChange={(value) => onChange?.({ dateOfBirth: value })}
              placeholder="DD/MM/YYYY"
            />
          ) : (
            <span className="text-base font-normal text-[#111827] dark:text-foreground leading-6">
              {formatDisplayDate(profile.dateOfBirth)}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label
            htmlFor={isEditing ? phoneId : undefined}
            className="text-[13px] font-medium text-[#6B7280] dark:text-muted-foreground leading-5"
          >
            Số điện thoại
          </Label>
          {isEditing ? (
            <Input
              id={phoneId}
              type="tel"
              maxLength={20}
              value={formData?.phoneNumber ?? ''}
              onChange={(e) => onChange?.({ phoneNumber: e.target.value })}
              placeholder="VD: 0912345678"
            />
          ) : (
            <span className="text-base font-normal text-[#111827] dark:text-foreground leading-6">
              {profile.phoneNumber || 'Chưa cập nhật'}
            </span>
          )}
        </div>
      </div>
    </section>
  )
}
