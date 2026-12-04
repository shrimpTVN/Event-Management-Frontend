import { Toaster } from '@/components/ui/sonner'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { apiClient } from '@/shared'
import { RegisterButton } from '../RegisterButton'
import { useAuthStore } from '@/features/auth'

vi.mock('@/shared', () => ({
  apiClient: {
    post: vi.fn(),
    patch: vi.fn(),
  },
}))

vi.mock('@/features/auth', () => ({
  useAuthStore: Object.assign(
    vi.fn(() => ({
      isAuthenticated: true,
      user: {
        id: '10',
        role: 'STUDENT',
        studentId: 'B2200001',
        isProfileComplete: true,
      },
    })),
    {
      getState: () => ({
        updateUser: vi.fn(),
      }),
    }
  ),
}))

function renderRegisterButton(props: Partial<React.ComponentProps<typeof RegisterButton>> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Toaster />
        <RegisterButton eventId="55" eventTitle="Ngày hội việc làm Bách khoa 2026" {...props} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('RegisterButton registration error modal', () => {
  afterEach(() => toast.dismiss())
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useAuthStore).mockReturnValue({
      isAuthenticated: true,
      user: { id: '10', role: 'STUDENT', studentId: 'B2200001', isProfileComplete: true },
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('shows an accessible profile prompt and dismisses it without registering', async () => {
    vi.mocked(useAuthStore).mockReturnValue({
      isAuthenticated: true,
      user: { id: '10', role: 'STUDENT', isProfileComplete: false },
    })
    renderRegisterButton()
    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký ngay' }))

    const dialog = await screen.findByRole('dialog', { name: 'Yêu cầu thông tin sinh viên' })
    expect(within(dialog).getByRole('button', { name: 'Để sau' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Cập nhật ngay' })).toBeInTheDocument()
    expect(apiClient.post).not.toHaveBeenCalled()
    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(apiClient.post).not.toHaveBeenCalled()
  })

  it('explains school restriction with the restricted schoolName and closes cleanly', async () => {
    vi.mocked(apiClient.post).mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          exceptionCode: 'EVENT.002',
          message: 'This event is only open to students from the designated school!',
        },
      },
    })

    renderRegisterButton({ schoolName: 'Trường Bách khoa' })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký ngay' }))

    const dialog = await screen.findByRole('dialog', { name: 'Đăng ký không thành công' })
    expect(dialog).toHaveTextContent('Sự kiện này chỉ dành cho sinh viên thuộc Trường Bách khoa.')
    expect(dialog).not.toHaveTextContent('chưa mở đăng ký')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Đã hiểu' }))
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Đăng ký không thành công' })
      ).not.toBeInTheDocument()
    )
  })

  it('registers with one click and shows success modal', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce(undefined)
    renderRegisterButton()
    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký ngay' }))

    const dialog = await screen.findByRole('dialog', { name: 'Đăng ký sự kiện thành công' })
    expect(apiClient.post).toHaveBeenCalledExactlyOnceWith('/registrations/me/events/55')
    expect(dialog).toHaveTextContent('Ngày hội việc làm Bách khoa 2026')
    expect(within(dialog).getByRole('button', { name: 'Xem lịch sử' })).toBeInTheDocument()

    const closeButtons = within(dialog).getAllByRole('button', { name: 'Đóng' })
    fireEvent.click(closeButtons[closeButtons.length - 1])
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Đăng ký sự kiện thành công' })
      ).not.toBeInTheDocument()
    )
    expect(screen.getByRole('button', { name: 'Đã đăng ký' })).toBeInTheDocument()
  })

  it('falls back to generic school restriction message when schoolName is omitted', async () => {
    vi.mocked(apiClient.post).mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          exceptionCode: 'EVENT.002',
          message: 'This event is only open to students from the designated school!',
        },
      },
    })

    renderRegisterButton()
    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký ngay' }))

    const dialog = await screen.findByRole('dialog', { name: 'Đăng ký không thành công' })
    expect(dialog).toHaveTextContent(
      'Sự kiện này chỉ dành cho sinh viên thuộc khoa/trường được chỉ định.'
    )
  })

  it('displays gender quota full message for EVENT.005 female participants', async () => {
    vi.mocked(apiClient.post).mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          exceptionCode: 'EVENT.005',
          message: 'Slots for female participants are full.',
        },
      },
    })

    renderRegisterButton()
    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký ngay' }))

    const dialog = await screen.findByRole('dialog', { name: 'Đăng ký không thành công' })
    expect(dialog).toHaveTextContent('Chỉ tiêu tham gia dành cho sinh viên nữ đã đủ.')
  })

  it('displays profile gender prompt and action button when gender update is required', async () => {
    vi.mocked(apiClient.post).mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          exceptionCode: 'EVENT.002',
          message: 'Please update your gender to Male or Female before registering for this event!',
        },
      },
    })

    renderRegisterButton()
    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký ngay' }))

    const dialog = await screen.findByRole('dialog', { name: 'Đăng ký không thành công' })
    expect(dialog).toHaveTextContent(
      'Vui lòng cập nhật giới tính (Nam hoặc Nữ) trong hồ sơ trước khi đăng ký sự kiện này.'
    )
    expect(within(dialog).getByRole('button', { name: 'Cập nhật hồ sơ' })).toBeInTheDocument()
  })

  it('closes cancellation confirmation and shows a success toast', async () => {
    vi.mocked(apiClient.patch).mockResolvedValueOnce(undefined)
    renderRegisterButton({ isRegistered: true, registrationStatus: 'REGISTERED' })

    fireEvent.click(screen.getByRole('button', { name: 'Đã đăng ký' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Hủy đăng ký' }))

    const confirmDialog = await screen.findByRole('dialog', { name: 'Hủy đăng ký sự kiện?' })
    expect(confirmDialog).toHaveTextContent('Ngày hội việc làm Bách khoa 2026')
    expect(confirmDialog.textContent).not.toContain('⚠️')

    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Xác nhận hủy' }))

    expect(apiClient.patch).toHaveBeenCalledExactlyOnceWith('/registrations/me/events/55/cancel', {
      reason: 'Hủy đăng ký từ giao diện',
    })

    expect(await screen.findByText('Đã hủy đăng ký')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đăng ký ngay' })).toBeInTheDocument()
  })

  it('keeps cancellation confirmation open with an inline error when cancellation fails', async () => {
    vi.mocked(apiClient.patch).mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          message: 'Đã hết thời hạn hủy đăng ký.',
        },
      },
    })
    renderRegisterButton({ isRegistered: true, registrationStatus: 'REGISTERED' })

    fireEvent.click(screen.getByRole('button', { name: 'Đã đăng ký' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Hủy đăng ký' }))

    const confirmDialog = await screen.findByRole('dialog', { name: 'Hủy đăng ký sự kiện?' })
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Xác nhận hủy' }))

    expect(await within(confirmDialog).findByRole('alert')).toHaveTextContent(
      'Đã hết thời hạn hủy đăng ký.'
    )
    expect(within(confirmDialog).getByRole('button', { name: 'Xác nhận hủy' })).toBeEnabled()
    expect(
      screen.queryByRole('dialog', { name: 'Đăng ký không thành công' })
    ).not.toBeInTheDocument()
  })
})
