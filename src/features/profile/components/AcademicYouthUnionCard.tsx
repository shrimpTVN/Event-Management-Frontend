import { EducationFields } from '@/shared/components/EducationFields'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import React, { useId } from 'react'
import type { StudentProfile } from '../types/profile.types'

interface AcademicYouthUnionCardProps {
  profile: StudentProfile
  isEditing?: boolean
  formData?: StudentProfile | null
  onChange?: (fields: Partial<StudentProfile>) => void
}

export const AcademicYouthUnionCard: React.FC<AcademicYouthUnionCardProps> = ({
  profile,
  isEditing = false,
  formData,
  onChange,
}) => {
  const mssvId = useId()
  const cohortId = useId()

  return (
    <div
      data-editing={isEditing}
      className="student-profile-section w-full max-w-[1112px] rounded-xl border border-border bg-white dark:bg-card p-6 sm:p-7 shadow-sm flex flex-col gap-5 transition-all"
    >
      {/* Card Section Header */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-medium text-[#1B4B8A] dark:text-primary tracking-normal uppercase">
          THÔNG TIN HỌC TẬP & ĐOÀN HỘI
        </h2>
        {isEditing && (
          <span className="whitespace-nowrap shrink-0 text-xs font-normal text-muted-foreground bg-muted/60 px-2.5 py-0.5 rounded-full">
            Đang chỉnh sửa
          </span>
        )}
      </div>

      {/* Fields Stack */}
      <div className="flex flex-col gap-6">
        {/* Row 1: MSSV & Khóa */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor={isEditing ? mssvId : undefined}
              className="text-[13px] font-medium text-[#6B7280] dark:text-muted-foreground leading-5"
            >
              MSSV
            </Label>
            {isEditing ? (
              <Input
                id={mssvId}
                type="text"
                value={profile.studentId}
                disabled
                className="bg-muted/50 text-muted-foreground select-none"
              />
            ) : (
              <span className="text-base font-normal text-[#111827] dark:text-foreground leading-6">
                {profile.studentId || 'Chưa cập nhật'}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor={isEditing ? cohortId : undefined}
              className="text-[13px] font-medium text-[#6B7280] dark:text-muted-foreground leading-5"
            >
              Khóa
            </Label>
            {isEditing ? (
              <Input
                id={cohortId}
                type="text"
                value={formData?.cohort ?? profile.cohort}
                disabled
                className="bg-muted/50 text-muted-foreground select-none"
              />
            ) : (
              <span className="text-base font-normal text-[#111827] dark:text-foreground leading-6">
                {profile.cohort || 'Chưa cập nhật'}
              </span>
            )}
          </div>
        </div>

        {isEditing && formData ? (
          <EducationFields
            schoolId={formData.schoolId}
            majorId={formData.majorId}
            onSchoolChange={(school) =>
              onChange?.({
                schoolId: school.id,
                faculty: school.name,
                majorId: undefined,
                major: '',
                majorCode: '',
              })
            }
            onMajorChange={(major) =>
              onChange?.({ majorId: major.id, major: major.name, majorCode: major.code })
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium text-[#6B7280] dark:text-muted-foreground leading-5">
                Khoa / Trường
              </span>
              <span className="text-base font-normal text-[#111827] dark:text-foreground leading-6">
                {profile.faculty || 'Chưa cập nhật'}
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium text-[#6B7280] dark:text-muted-foreground leading-5">
                Ngành học
              </span>
              <span className="text-base font-normal text-[#111827] dark:text-foreground leading-6">
                {profile.major || 'Chưa cập nhật'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
