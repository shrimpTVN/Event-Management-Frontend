import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { ProfilePage } from '../ProfilePage'
import type { StudentProfile } from '@/features/profile'

const mocks = vi.hoisted(() => ({
  getMyProfile: vi.fn(),
  updateMyProfile: vi.fn(),
  updateMyStaffProfile: vi.fn(),
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}))

vi.mock('@/features/profile', async () => {
  const actual = await vi.importActual<typeof import('@/features/profile')>('@/features/profile')
  return {
    ...actual,
    profileService: {
      ...actual.profileService,
      getMyProfile: mocks.getMyProfile,
      updateMyProfile: mocks.updateMyProfile,
      updateMyStaffProfile: mocks.updateMyStaffProfile,
    },
  }
})

vi.mock('@/features/events', () => ({
  StudentLeftSidebar: () => <nav aria-label="Sidebar sinh viên" />,
}))

vi.mock('@/features/auth/components/PasswordSettings', () => ({
  PasswordSettings: () => <section aria-label="Cài đặt mật khẩu" />,
}))

vi.mock('@/shared/components/EducationFields', () => ({
  EducationFields: ({ schoolId, majorId }: { schoolId?: number; majorId?: number }) => (
    <div data-testid="education-fields" data-school-id={schoolId} data-major-id={majorId} />
  ),
}))

vi.mock('@/shared/lib/notify', () => ({
  notify: {
    success: mocks.notifySuccess,
    error: mocks.notifyError,
  },
}))

const baseStudentProfile: StudentProfile = {
  id: '10',
  fullName: 'Đoàn Tài Lộc',
  status: 'Đang học',
  studentId: 'B2300000',
  classId: 'DI2396A1',
  cohort: 'K49',
  dateOfBirth: '',
  gender: 'Nam',
  bio: '',
  phoneNumber: '',
  email: 'loc@student.ctu.edu.vn',
  faculty: 'Trường Công nghệ Thông tin và Truyền thông',
  major: 'Kỹ thuật phần mềm',
  majorCode: '7480103',
  academicProgram: '',
  youthUnionBranch: '',
  schoolId: 2,
  majorId: 20,
  roles: ['STUDENT'],
  hasStaffProfile: false,
  staffId: '',
  orgName: '',
  title: '',
  avatarUrl: 'https://cdn.example.com/avatar.png',
}

function renderProfilePage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('ProfilePage', () => {
  it('hides the class field and omits Fanpage Admin section when student has no staff profile', async () => {
    mocks.getMyProfile.mockResolvedValue(baseStudentProfile)
    renderProfilePage()

    await screen.findByText('THÔNG TIN HỌC TẬP & ĐOÀN HỘI')
    expect(screen.queryByText(/Lớp sinh hoạt/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Lớp:/)).not.toBeInTheDocument()
    expect(screen.queryByText('DI2396A1')).not.toBeInTheDocument()
    expect(screen.queryByText('HỒ SƠ FANPAGE ADMIN')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Cập nhật/i }))
    expect(screen.queryByText(/Lớp sinh hoạt/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Tải ảnh từ máy/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Hoặc nhập link URL/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đổi ảnh đại diện' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Giới tính' })).toBeInTheDocument()
    expect(document.querySelector('.student-profile-header')?.className).toContain('bg-white')
    document.querySelectorAll('.student-profile-section').forEach((card) => {
      expect(card.className).toContain('bg-white')
    })
  })

  it('displays Fanpage Admin profile below academic info and saves staff updates', async () => {
    const dualProfile: StudentProfile = {
      ...baseStudentProfile,
      roles: ['STUDENT', 'FANPAGE_ADMIN'],
      hasStaffProfile: true,
      staffId: 'CB-0104',
      orgName: 'CLB Tin học CTU',
      title: 'Phó chủ nhiệm',
      dateOfBirth: '2005-03-15',
      phoneNumber: '0912345678',
    }
    const updatedDualProfile: StudentProfile = {
      ...dualProfile,
      title: 'Chủ nhiệm CLB',
      phoneNumber: '0987654321',
    }

    mocks.getMyProfile.mockResolvedValueOnce(dualProfile).mockResolvedValueOnce(updatedDualProfile)
    mocks.updateMyStaffProfile.mockResolvedValue(updatedDualProfile)

    renderProfilePage()

    const academicHeading = await screen.findByText('THÔNG TIN HỌC TẬP & ĐOÀN HỘI')
    const staffHeading = screen.getByText('HỒ SƠ FANPAGE ADMIN')
    expect(
      Boolean(
        academicHeading.compareDocumentPosition(staffHeading) & Node.DOCUMENT_POSITION_FOLLOWING
      )
    ).toBe(true)

    expect(screen.getByText('CB-0104')).toBeInTheDocument()
    expect(screen.getByText('CLB Tin học CTU')).toBeInTheDocument()
    expect(screen.getByText('Phó chủ nhiệm')).toBeInTheDocument()
    expect(screen.getByText('15/03/2005')).toBeInTheDocument()
    expect(screen.getAllByText('0912345678').length).toBeGreaterThanOrEqual(1)

    fireEvent.click(screen.getByRole('button', { name: /Cập nhật/i }))
    fireEvent.change(screen.getByLabelText('Chức vụ'), { target: { value: 'Chủ nhiệm CLB' } })
    const staffSection = screen.getByRole('region', { name: 'Hồ sơ Fanpage Admin' })
    const staffPhoneInput = staffSection.querySelector('input[type="tel"]') as HTMLInputElement
    fireEvent.change(staffPhoneInput, { target: { value: '0987654321' } })

    fireEvent.click(screen.getAllByRole('button', { name: 'Lưu thay đổi' })[0])

    await waitFor(() => expect(mocks.updateMyStaffProfile).toHaveBeenCalledTimes(1))
    expect(mocks.updateMyProfile).not.toHaveBeenCalled()
    expect(mocks.updateMyStaffProfile).toHaveBeenCalledWith(
      {
        title: 'Chủ nhiệm CLB',
        phoneNumber: '0987654321',
        dateOfBirth: '2005-03-15',
      },
      expect.objectContaining({ staffId: 'CB-0104' })
    )
    expect(mocks.notifySuccess).toHaveBeenCalled()
  })
})
