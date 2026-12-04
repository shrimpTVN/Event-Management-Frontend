import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { apiClient } from '@/shared'
import { RegisterButton } from '../RegisterButton'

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
        <RegisterButton eventId="55" eventTitle="Ngày hội việc làm Bách khoa 2026" {...props} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('RegisterButton registration error modal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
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
      expect(screen.queryByRole('dialog', { name: 'Đăng ký không thành công' })).not.toBeInTheDocument()
    )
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
})
