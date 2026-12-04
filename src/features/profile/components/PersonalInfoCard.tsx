import React, { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { StudentProfile } from '../types/profile.types'

interface PersonalInfoCardProps {
  profile: StudentProfile
  isEditing?: boolean
  formData?: StudentProfile | null
  onChange?: (fields: Partial<StudentProfile>) => void
}

export const PersonalInfoCard: React.FC<PersonalInfoCardProps> = ({
  profile,
  isEditing = false,
  formData,
  onChange,
}) => {
  const fullNameId = useId()
  const genderId = useId()

  return (
    <div
      data-editing={isEditing}
      className="student-profile-section w-full max-w-[1112px] rounded-xl border border-border bg-white dark:bg-card p-6 sm:p-7 shadow-sm flex flex-col gap-5 transition-all"
    >
      {/* Card Section Header */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-medium text-[#1B4B8A] dark:text-primary tracking-normal uppercase">
          THÔNG TIN CÁ NHÂN
        </h2>
        {isEditing && (
          <span className="whitespace-nowrap shrink-0 text-xs font-normal text-muted-foreground bg-muted/60 px-2.5 py-0.5 rounded-full">
            Đang chỉnh sửa
          </span>
        )}
      </div>

      {/* 2-Column Fields Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {/* Họ và tên */}
        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor={isEditing ? fullNameId : undefined}
            className="text-[13px] font-medium text-[#6B7280] dark:text-muted-foreground leading-5"
          >
            Họ và tên
          </Label>
          {isEditing ? (
            <Input
              id={fullNameId}
              type="text"
              value={formData?.fullName ?? ''}
              onChange={(e) => onChange?.({ fullName: e.target.value })}
              placeholder="Nhập họ và tên đầy đủ"
            />
          ) : (
            <span className="text-base font-normal text-[#111827] dark:text-foreground leading-6">
              {profile.fullName || 'Chưa cập nhật'}
            </span>
          )}
        </div>

        {/* Giới tính */}
        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor={isEditing ? genderId : undefined}
            className="text-[13px] font-medium text-[#6B7280] dark:text-muted-foreground leading-5"
          >
            Giới tính
          </Label>
          {isEditing ? (
            <Select
              value={formData?.gender || ''}
              onValueChange={(value) =>
                onChange?.({ gender: value as StudentProfile['gender'] })
              }
            >
              <SelectTrigger id={genderId} aria-label="Giới tính">
                <SelectValue placeholder="Chọn giới tính" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Nam">Nam</SelectItem>
                <SelectItem value="Nữ">Nữ</SelectItem>
                <SelectItem value="Khác">Khác</SelectItem>
              </SelectContent>
            </Select>
          ) : (
            <span className="text-base font-normal text-[#111827] dark:text-foreground leading-6">
              {profile.gender || 'Chưa cập nhật'}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
