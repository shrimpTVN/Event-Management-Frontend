import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { extractStudentIdFromEmail } from '../../utils/studentProfileUtils'
import { StudentProfileForm } from '../StudentProfileForm'
import { authService } from '../../services/authService'
import { useAuthStore } from '../../store/authStore'
import { RoleEnum } from '../../types/auth.types'

const mockNavigate = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

vi.mock('@/shared', async () => ({
  ...(await vi.importActual<typeof import('@/shared')>('@/shared')),
  apiClient: {
    get: vi.fn().mockResolvedValue({
      email: 'locb2303827@student.ctu.edu.vn',
      studentProfile: null,
    }),
  },
}))

vi.mock('../../services/authService', () => ({
  authService: {
    completeStudentProfile: vi.fn(),
  },
}))

vi.mock('@/shared/components/EducationFields', () => ({
  EducationFields: ({
    onSchoolChange,
    onMajorChange,
  }: {
    onSchoolChange: (school: { id: number; name: string }) => void
    onMajorChange: (major: { id: number; name: string }) => void
  }) => (
    <div>
      <button
        type="button"
        onClick={() => onSchoolChange({ id: 7, name: 'Trường CNTT' })}
      >
        Chọn Khoa Mock
      </button>
      <button
        type="button"
        onClick={() => onMajorChange({ id: 71, name: 'Kỹ thuật phần mềm' })}
      >
        Chọn Ngành Mock
      </button>
    </div>
  ),
}))

vi.mock('@/components/ui/select', () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value?: string
    onValueChange: (val: string) => void
    children: React.ReactNode
  }) => (
    <div>
      <select
        aria-label="Khóa học"
        value={value || ''}
        onChange={(e) => onValueChange(e.target.value)}
      >
        <option value="">-- Chọn --</option>
        <option value="MALE">Nam</option>
        <option value="FEMALE">Nữ</option>
        <option value="Khóa 49 (2023 - 2027)">Khóa 49 (2023 - 2027)</option>
      </select>
      {children}
    </div>
  ),
  SelectTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectValue: () => null,
  SelectContent: () => null,
  SelectItem: () => null,
}))

describe('extractStudentIdFromEmail', () => {
  it('extracts MSSV from CTU student email format (e.g. nghiab2303832@student.ctu.edu.vn)', () => {
    expect(extractStudentIdFromEmail('nghiab2303832@student.ctu.edu.vn')).toBe('B2303832')
  })

  it('extracts MSSV from locb2303827@student.ctu.edu.vn', () => {
    expect(extractStudentIdFromEmail('locb2303827@student.ctu.edu.vn')).toBe('B2303827')
  })

  it('extracts MSSV when username is directly the student code', () => {
    expect(extractStudentIdFromEmail('b2303827@student.ctu.edu.vn')).toBe('B2303827')
  })

  it('extracts MSSV with other prefix letters (e.g. C, M)', () => {
    expect(extractStudentIdFromEmail('hoangm2301234@student.ctu.edu.vn')).toBe('M2301234')
  })

  it('returns empty string for non-student emails without code pattern', () => {
    expect(extractStudentIdFromEmail('admin@ctu.edu.vn')).toBe('')
    expect(extractStudentIdFromEmail('')).toBe('')
  })
})

describe('StudentProfileForm UI & Submission', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      user: {
        id: '10',
        email: 'locb2303827@student.ctu.edu.vn',
        name: 'Sinh viên CTU',
        role: RoleEnum.STUDENT,
        roles: ['ROLE_STUDENT'],
        createdAt: '2026-01-01T00:00:00Z',
        isProfileComplete: false,
      },
      token: null,
      isAuthenticated: true,
    })
  })

  function renderForm() {
    return render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient()}>
          <StudentProfileForm />
        </QueryClientProvider>
      </MemoryRouter>
    )
  }

  function fillValidForm() {
    fireEvent.change(screen.getByPlaceholderText('Ví dụ: Nguyễn Văn A'), {
      target: { value: 'Nguyễn Văn A' },
    })
    const selects = screen.getAllByLabelText('Khóa học')
    fireEvent.change(selects[0], {
      target: { value: 'MALE' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Chọn Khoa Mock' }))
    fireEvent.click(screen.getByRole('button', { name: 'Chọn Ngành Mock' }))
    fireEvent.change(selects[1], {
      target: { value: 'Khóa 49 (2023 - 2027)' },
    })
  }

  it('renders skip buttons allowing student to skip profile completion', () => {
    renderForm()

    const skipButtons = screen.getAllByRole('button', { name: /Cập nhật sau/i })
    expect(skipButtons.length).toBeGreaterThanOrEqual(1)

    fireEvent.click(skipButtons[skipButtons.length - 1])
    expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true })
  })

  it('submits through authService.completeStudentProfile and marks profile complete', async () => {
    vi.mocked(authService.completeStudentProfile).mockResolvedValue({
      id: '10',
      email: 'locb2303827@student.ctu.edu.vn',
      name: 'Nguyễn Văn A',
      studentId: 'B2303827',
      role: RoleEnum.STUDENT,
      roles: ['STUDENT'],
      createdAt: '2026-01-01T00:00:00Z',
      isProfileComplete: true,
    })

    renderForm()
    fillValidForm()

    fireEvent.click(screen.getByRole('button', { name: /Lưu hồ sơ/i }))

    await waitFor(() => {
      expect(authService.completeStudentProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          fullName: 'Nguyễn Văn A',
          studentId: 'B2303827',
          schoolId: 7,
          majorId: 71,
        })
      )
    })

    expect(useAuthStore.getState().user?.isProfileComplete).toBe(true)
    expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true })
  })

  it('displays studentId field error on STUDENT.002 and alert on STUDENT.003', async () => {
    vi.mocked(authService.completeStudentProfile)
      .mockRejectedValueOnce({
        response: { data: { exceptionCode: 'STUDENT.002', message: 'Duplicate' } },
      })
      .mockRejectedValueOnce({
        response: { data: { exceptionCode: 'STUDENT.003', message: 'Already linked' } },
      })

    renderForm()
    fillValidForm()

    fireEvent.click(screen.getByRole('button', { name: /Lưu hồ sơ/i }))
    await waitFor(() => {
      expect(
        screen.getByText(/Mã số sinh viên này đã tồn tại trên hệ thống/i)
      ).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /Lưu hồ sơ/i }))
    await waitFor(() => {
      expect(
        screen.getByText(/Tài khoản này đã được liên kết với một hồ sơ sinh viên khác/i)
      ).toBeInTheDocument()
    })
  })
})
