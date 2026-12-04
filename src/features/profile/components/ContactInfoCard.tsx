import React, { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { StudentProfile } from '../types/profile.types'

interface ContactInfoCardProps {
  profile: StudentProfile
  isEditing?: boolean
  formData?: StudentProfile | null
  onChange?: (fields: Partial<StudentProfile>) => void
  onAddPhone?: () => void
}

export const ContactInfoCard: React.FC<ContactInfoCardProps> = ({
  profile,
  isEditing = false,
  formData,
  onChange,
  onAddPhone,
}) => {
  const phoneId = useId()
  const emailId = useId()

  return (
    <div
      data-editing={isEditing}
      className="student-profile-section w-full max-w-[1112px] rounded-xl border border-border bg-white dark:bg-card p-6 sm:p-7 shadow-sm flex flex-col gap-5 transition-all"
    >
      {/* Card Section Header */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-medium text-[#1B4B8A] dark:text-primary tracking-normal uppercase">
          THÔNG TIN LIÊN HỆ
        </h2>
        {isEditing && (
          <span className="whitespace-nowrap shrink-0 text-xs font-normal text-muted-foreground bg-muted/60 px-2.5 py-0.5 rounded-full">
            Đang chỉnh sửa
          </span>
        )}
      </div>

      {/* 2-Column Fields Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {/* Số điện thoại cá nhân */}
        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor={isEditing ? phoneId : undefined}
            className="text-[13px] font-medium text-[#6B7280] dark:text-muted-foreground leading-5"
          >
            Số điện thoại cá nhân
          </Label>
          {isEditing ? (
            <Input
              id={phoneId}
              type="tel"
              value={formData?.phoneNumber ?? ''}
              onChange={(e) => onChange?.({ phoneNumber: e.target.value })}
              placeholder="VD: 0912345678"
            />
          ) : profile.phoneNumber ? (
            <span className="text-base font-normal text-[#111827] dark:text-foreground leading-6">
              {profile.phoneNumber}
            </span>
          ) : (
            <div className="flex items-center gap-2.5 text-base leading-6">
              <span className="text-[#9CA3AF] dark:text-muted-foreground font-normal">
                Chưa cập nhật.
              </span>
              <button
                type="button"
                onClick={onAddPhone}
                className="text-[#008CCC] hover:text-[#0077B3] dark:text-[#38BDF8] font-normal cursor-pointer hover:underline p-0 m-0 bg-transparent border-0"
              >
                Thêm
              </button>
            </div>
          )}
        </div>

        {/* Email sinh viên */}
        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor={isEditing ? emailId : undefined}
            className="text-[13px] font-medium text-[#6B7280] dark:text-muted-foreground leading-5"
          >
            Email sinh viên
          </Label>
          {isEditing ? (
            <div className="flex flex-col gap-1">
              <Input
                id={emailId}
                type="email"
                value={profile.email}
                disabled
                className="bg-muted/50 text-muted-foreground select-none"
              />
              <span className="text-[11px] text-muted-foreground">
                Email trường cấp cố định, không thể chỉnh sửa.
              </span>
            </div>
          ) : (
            <span className="text-base font-normal text-[#111827] dark:text-foreground leading-6 break-all">
              {profile.email}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
