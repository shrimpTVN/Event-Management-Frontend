import { afterEach, describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { apiClient } from '@/shared'
import { useAuthStore } from '../../store/authStore'
import { RoleEnum } from '../../types/auth.types'
import {
  extractStaffIdFromEmail,
  normalizeOrgName,
  CTU_DEPARTMENTS,
} from '../../utils/staffProfileUtils'
import { PositionCombobox, StaffProfileForm } from '../StaffProfileForm'

describe('normalizeOrgName', () => {
  it('ensures every CTU department normalizes to <= 20 characters matching backend constraint', () => {
    CTU_DEPARTMENTS.forEach((dept) => {
      const normalized = normalizeOrgName(dept)
      expect(normalized.length).toBeLessThanOrEqual(20)
    })
  })

  it('normalizes Truong Cong nghe Thong tin va Truyen thong to <= 20 characters', () => {
    const res = normalizeOrgName('Trường Công nghệ Thông tin và Truyền thông')
    expect(res).toBe('Trường CNTT & TT')
    expect(res.length).toBeLessThanOrEqual(20)
  })

  it('safely handles undefined or empty string', () => {
    expect(normalizeOrgName('')).toBe('Đoàn - Hội Trường')
    expect(normalizeOrgName(undefined)).toBe('Đoàn - Hội Trường')
  })
})

describe('extractStaffIdFromEmail', () => {
  it('extracts staff ID from email username with CB prefix', () => {
    expect(extractStaffIdFromEmail('cb02934@ctu.edu.vn')).toBe('CB02934')
    expect(extractStaffIdFromEmail('minhcb02934@ctu.edu.vn')).toBe('CB02934')
  })

  it('returns empty string when no staff code pattern found', () => {
    expect(extractStaffIdFromEmail('loc@ctu.edu.vn')).toBe('')
    expect(extractStaffIdFromEmail('')).toBe('')
  })
})

describe('PositionCombobox', () => {
  const ComboboxWrapper = ({ initialValue = '' }: { initialValue?: string }) => {
    const [val, setVal] = useState(initialValue)
    return <PositionCombobox value={val} onChange={setVal} />
  }

  it('renders input with placeholder and opens dropdown on click or focus', () => {
    render(<ComboboxWrapper />)
    const input = screen.getByPlaceholderText('Chọn gợi ý hoặc tự nhập chức vụ...')
    expect(input).toBeInTheDocument()

    // Focus opens dropdown
    fireEvent.focus(input)
    expect(screen.getByText('Cán bộ Đoàn / Hội')).toBeInTheDocument()
    expect(screen.getByText('Cố vấn học tập')).toBeInTheDocument()
  })

  it('filters suggestions dynamically as user types', () => {
    render(<ComboboxWrapper />)
    const input = screen.getByPlaceholderText('Chọn gợi ý hoặc tự nhập chức vụ...')
    fireEvent.change(input, { target: { value: 'Bí thư' } })

    expect(screen.getByText('Bí thư / Phó Bí thư Đoàn cơ sở')).toBeInTheDocument()
    expect(screen.queryByText('Cố vấn học tập')).not.toBeInTheDocument()
  })

  it('selects suggestion upon click and updates input value', () => {
    render(<ComboboxWrapper />)
    const input = screen.getByPlaceholderText(
      'Chọn gợi ý hoặc tự nhập chức vụ...'
    ) as HTMLInputElement
    fireEvent.focus(input)

    const option = screen.getByText('Giảng viên quản trị sự kiện')
    fireEvent.click(option)

    expect(input.value).toBe('Giảng viên quản trị sự kiện')
    expect(screen.queryByText('Cán bộ Đoàn / Hội')).not.toBeInTheDocument()
  })

  it('allows custom position typing and displays custom option pill', () => {
    render(<ComboboxWrapper />)
    const input = screen.getByPlaceholderText(
      'Chọn gợi ý hoặc tự nhập chức vụ...'
    ) as HTMLInputElement
    fireEvent.change(input, { target: { value: 'Trưởng nhóm Nghiên cứu AI' } })

    expect(screen.getByText(/Sử dụng chức vụ tự nhập/i)).toBeInTheDocument()
    expect(screen.getByText(/"Trưởng nhóm Nghiên cứu AI"/i)).toBeInTheDocument()
    expect(input.value).toBe('Trưởng nhóm Nghiên cứu AI')
  })
})

describe('fanpage profile for a student', () => {
  afterEach(() => {
    useAuthStore.getState().clearAuth()
    vi.restoreAllMocks()
  })

  it('sends the account MSSV as staffId and returns without changing the student role', async () => {
    useAuthStore.getState().setAuth({
      id: '12',
      email: 'locb2303827@student.ctu.edu.vn',
      name: 'Nguyễn Văn Lộc',
      role: RoleEnum.STUDENT,
      roles: [RoleEnum.STUDENT],
      studentId: 'B2300001',
      isProfileComplete: false,
      createdAt: '2026-01-01',
    })
    vi.spyOn(apiClient, 'get')
      .mockResolvedValueOnce({ status: 'PROFILE_REQUIRED' })
      .mockResolvedValueOnce({ email: 'locb2303827@student.ctu.edu.vn', studentProfile: null })
    const save = vi.spyOn(apiClient, 'post').mockResolvedValue({
      userId: 12,
      roles: ['STUDENT'],
      staffProfile: { staffId: 'B2303827' },
    })
    render(
      <MemoryRouter initialEntries={['/register/fanpage/profile']}>
        <Routes>
          <Route
            path="/register/fanpage/profile"
            element={<StaffProfileForm forFanpageRegistration />}
          />
          <Route path="/register/fanpage" element={<p>Trang đăng ký fanpage</p>} />
        </Routes>
      </MemoryRouter>
    )

    const studentId = screen.getByLabelText(/Mã số sinh viên/)
    await waitFor(() => expect(studentId).toHaveValue('B2303827'))
    expect(studentId).toBeDisabled()
    expect(screen.getByLabelText('Email trường')).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/CLB \/ Đội \/ Nhóm hoặc đơn vị/), {
      target: { value: 'CLB Sáng tạo Trẻ CTU' },
    })
    fireEvent.change(screen.getByLabelText(/Chức vụ/), { target: { value: 'Đại diện' } })
    fireEvent.change(screen.getByLabelText(/Số điện thoại công việc/), {
      target: { value: '0912345678' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))

    expect(await screen.findByText('Trang đăng ký fanpage')).toBeInTheDocument()
    expect(save).toHaveBeenCalledWith(
      '/users/me/staff-profile',
      expect.objectContaining({
        staffProfile: expect.objectContaining({
          staffId: 'B2303827',
          orgName: 'CLB Sáng tạo Trẻ CTU',
        }),
      })
    )
    expect(useAuthStore.getState().user).toMatchObject({
      role: RoleEnum.STUDENT,
      isProfileComplete: false,
    })
  })
})
