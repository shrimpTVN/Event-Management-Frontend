import { notify } from '@/shared/lib/notify'
import { PasswordSettings } from '@/features/auth/components/PasswordSettings'
import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Check, X, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { resolveApiErrorMessage } from '@/shared/utils/apiError'
import { StudentLeftSidebar } from '@/features/events'
import { useAuthStore } from '@/features/auth/store/authStore'
import {
  ProfileHeaderCard,
  PersonalInfoCard,
  ContactInfoCard,
  AcademicYouthUnionCard,
  FanpageAdminProfileCard,
  profileService,
  type StudentProfile,
} from '@/features/profile'

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [isEditing, setIsEditing] = useState(false)
  const [formData, setFormData] = useState<StudentProfile | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile', 'me'],
    queryFn: () => profileService.getMyProfile(),
  })

  const handleStartEdit = () => {
    if (profile) {
      setFormData({ ...profile })
      setIsEditing(true)
    }
  }

  const handleCancelEdit = () => {
    setFormData(null)
    setIsEditing(false)
  }

  const handleFieldChange = (fields: Partial<StudentProfile>) => {
    setFormData((prev) => (prev ? { ...prev, ...fields } : null))
  }

  const handleSaveProfile = async () => {
    if (!formData) return
    setIsSaving(true)
    try {
      const hasStudentProfile = Boolean(profile?.studentId || profile?.majorId)
      const hasStaffProfile = Boolean(profile?.hasStaffProfile)
      const staffFieldsChanged =
        hasStaffProfile &&
        profile != null &&
        (['title', 'phoneNumber', 'dateOfBirth'] as const).some(
          (key) => (formData[key] ?? '') !== (profile[key] ?? '')
        )

      let saved: StudentProfile
      if (hasStudentProfile) {
        const studentFieldsChanged =
          !hasStaffProfile ||
          !staffFieldsChanged ||
          profile?.fullName !== formData.fullName ||
          profile?.gender !== formData.gender ||
          profile?.avatarUrl !== formData.avatarUrl ||
          profile?.schoolId !== formData.schoolId ||
          profile?.majorId !== formData.majorId

        saved = studentFieldsChanged ? await profileService.updateMyProfile(formData) : profile!

        if (staffFieldsChanged) {
          await profileService.updateMyStaffProfile(
            {
              title: formData.title,
              phoneNumber: formData.phoneNumber,
              dateOfBirth: formData.dateOfBirth,
            },
            {
              ...profile!,
              fullName: saved.fullName,
              gender: saved.gender,
              avatarUrl: saved.avatarUrl,
            }
          )
          saved = await profileService.getMyProfile()
        }
      } else if (hasStaffProfile) {
        await profileService.updateMyStaffProfile(formData, profile!)
        saved = await profileService.getMyProfile()
      } else {
        saved = await profileService.updateMyProfile(formData)
      }

      queryClient.setQueryData(['profile', 'me'], saved)
      useAuthStore.getState().updateUser({
        avatarUrl: saved.avatarUrl,
        name: saved.fullName,
        studentId: saved.studentId,
        gender: saved.gender === 'Nam' ? 'MALE' : saved.gender === 'Nữ' ? 'FEMALE' : 'OTHER',
      })
      void queryClient.invalidateQueries({ queryKey: ['events', 'recommendations'] })
      void queryClient.invalidateQueries({ queryKey: ['my-profile'] })
      void queryClient.invalidateQueries({ queryKey: ['fanpage-members'] })
      notify.success('Đã lưu thông tin hồ sơ sinh viên thành công!')
      setIsEditing(false)
      setFormData(null)
    } catch (err: any) {
      notify.error(resolveApiErrorMessage(err, 'Đã có lỗi khi lưu, vui lòng thử lại!'))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      {/* Main Container Layout: Left sidebar (240px) + Main Content (gap 24px) */}
      <div className="w-full flex-1 min-h-0 flex items-start justify-between px-3 sm:px-6 gap-4 xl:gap-6 overflow-hidden">
        {/* Left Column: Fixed Navigation Sidebar (Figma width: 240px) */}
        <aside className="hidden xl:block w-[240px] min-w-[240px] max-w-[240px] shrink-0 h-full overflow-y-auto pt-4 pb-28 sm:pb-36 px-0 sidebar-scrollbar">
          <StudentLeftSidebar />
        </aside>

        {/* Right Main Content: Vertical stack of full-width cards with 12px gap */}
        <main
          data-student-scroll
          className="flex-1 min-w-0 h-full overflow-y-auto pt-4 pb-12 px-1 sm:pl-8 custom-scrollbar flex flex-col items-center"
        >
          <div className="w-full max-w-[1112px] flex flex-col gap-3">
            {isLoading ? (
              <div className="w-full rounded-2xl border border-border bg-white dark:bg-card p-12 flex flex-col items-center justify-center gap-3 shadow-sm">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Đang tải hồ sơ sinh viên...</p>
              </div>
            ) : profile ? (
              <>
                {!profile.studentId && (
                  <div className="w-full rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 text-sm text-foreground">
                      <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">Hồ sơ sinh viên chưa được khởi tạo</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Vui lòng hoàn thiện mã số sinh viên, khóa học và ngành học trước khi đăng ký sự kiện.
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => navigate('/onboarding/student?redirect=/profile')}
                      className="shrink-0 rounded-lg"
                    >
                      Hoàn thiện hồ sơ sinh viên
                    </Button>
                  </div>
                )}

                {/* 1. Header Overview Card */}
                <ProfileHeaderCard
                  profile={profile}
                  isEditing={isEditing}
                  formData={formData}
                  onChange={handleFieldChange}
                  onEdit={handleStartEdit}
                  onSave={handleSaveProfile}
                  onCancel={handleCancelEdit}
                  isSaving={isSaving}
                />

                {/* 2. Personal Info Card */}
                <PersonalInfoCard
                  profile={profile}
                  isEditing={isEditing}
                  formData={formData}
                  onChange={handleFieldChange}
                />

                {/* 3. Contact Info Card */}
                <ContactInfoCard
                  profile={profile}
                  isEditing={isEditing}
                  formData={formData}
                  onChange={handleFieldChange}
                  onAddPhone={handleStartEdit}
                />

                {/* 4. Academic & Youth Union Info Card */}
                <AcademicYouthUnionCard
                  profile={profile}
                  isEditing={isEditing}
                  formData={formData}
                  onChange={handleFieldChange}
                />

                {/* 5. Fanpage Admin Profile Card (shown when student also has staff profile) */}
                {profile.hasStaffProfile && (
                  <FanpageAdminProfileCard
                    profile={profile}
                    isEditing={isEditing}
                    formData={formData}
                    onChange={handleFieldChange}
                  />
                )}

                <PasswordSettings />
                {/* Bottom Action Bar in Edit Mode */}
                {isEditing && (
                  <div className="w-full flex items-center justify-end gap-3 p-4 bg-white dark:bg-card border border-border rounded-xl shadow-xs mt-1 animate-in fade-in">
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-border bg-white dark:bg-card hover:bg-muted text-foreground text-sm font-semibold transition-colors cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                      <span>Hủy bỏ</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveProfile}
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#1B365D] hover:bg-[#1B4B8A] dark:bg-primary dark:hover:bg-primary/90 text-white text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      {isSaving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4" />
                      )}
                      <span>Lưu thay đổi</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="w-full rounded-2xl border border-dashed border-border bg-white dark:bg-card p-12 text-center flex flex-col items-center justify-center gap-3 shadow-sm">
                <h3 className="font-semibold text-foreground text-base">Chưa có thông tin hồ sơ</h3>
                <p className="text-xs sm:text-sm text-muted-foreground max-w-sm">
                  Vui lòng cập nhật thông tin sinh viên để đăng ký tham gia sự kiện và tích lũy điểm
                  rèn luyện.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/onboarding/student?redirect=/profile')}
                  className="mt-2 px-5 py-2.5 bg-[#1B4B8A] hover:bg-[#1E40AF] text-white text-sm font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
                >
                  Cập nhật thông tin sinh viên ngay
                </button>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}
