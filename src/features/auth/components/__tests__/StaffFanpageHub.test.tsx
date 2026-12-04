import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { apiClient } from '@/shared/services/api'
import { authService } from '../../services/authService'
import { useAuthStore } from '../../store/authStore'
import { RoleEnum } from '../../types/auth.types'
import { StaffFanpageHub } from '../StaffFanpageHub'

// Mock apiClient at source
vi.mock('@/shared/services/api', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn().mockResolvedValue({}),
    patch: vi.fn().mockResolvedValue({}),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
  setAuthTokenGetter: vi.fn(),
  setOnUnauthorized: vi.fn(),
}))

describe('StaffFanpageHub', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.getState().clearAuth()
  })

  it('renders correctly with loaded fanpages', async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.includes('invitations')) {
        return Promise.resolve([])
      }
      return Promise.resolve([
        {
          id: '101',
          code: 'TEST',
          name: 'Fanpage Thử Nghiệm API',
          orgName: 'Fanpage Thử Nghiệm API',
          role: 'Quản trị viên',
          permissions: 'Toàn quyền',
        },
      ])
    })

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <StaffFanpageHub />
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(screen.getByRole('heading', { name: 'Fanpage của bạn' })).toBeInTheDocument()
    expect(await screen.findByText('Fanpage Thử Nghiệm API')).toBeInTheDocument()
    expect(screen.getAllByText('Fanpage Thử Nghiệm API')).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'Đã tham gia (1)' })).toBeInTheDocument()
    expect(screen.getByTestId('role-badge-101')).toHaveTextContent('Quản trị viên')
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Vào làm việc Fanpage Thử Nghiệm API' })
    ).toHaveAttribute('href', '/fanpage/admin?fanpageId=101')
  })

  it('renders empty state when staff has no fanpages yet', async () => {
    vi.mocked(apiClient.get).mockImplementation(() => Promise.resolve([]))

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <StaffFanpageHub />
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(await screen.findByText('Bạn chưa tham gia Fanpage nào.')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Đăng ký fanpage' })).toHaveLength(1)
  })

  it('filters longer lists by fanpage name or unit without requiring accents', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) =>
      url === '/fanpages/my-fanpages'
        ? [
            { id: '1', name: 'Sáng tạo trẻ', orgName: 'Trường Bách Khoa' },
            ...Array.from({ length: 4 }, (_, index) => ({
              id: String(index + 2),
              name: 'CLB ' + (index + 2),
              orgName: 'Trường Kinh tế',
            })),
          ]
        : []
    )
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <StaffFanpageHub />
        </MemoryRouter>
      </QueryClientProvider>
    )
    const search = await screen.findByRole('searchbox')
    fireEvent.change(search, { target: { value: 'bach khoa' } })
    expect(screen.getByText('Sáng tạo trẻ')).toBeInTheDocument()
    expect(screen.queryByText('CLB 2')).not.toBeInTheDocument()
    fireEvent.change(search, { target: { value: 'không khớp' } })
    expect(screen.getByText('Không tìm thấy fanpage phù hợp.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Xóa tìm kiếm' }))
    expect(screen.getByText('CLB 2')).toBeInTheDocument()
  })

  it('shows error alert instead of empty fanpage message when /fanpages/my-fanpages rejects', async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.includes('invitations')) return Promise.resolve([])
      return Promise.reject(new Error('500'))
    })

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <StaffFanpageHub />
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(await screen.findByText('Không tải được danh sách fanpage')).toBeInTheDocument()
    expect(screen.queryByText('Bạn chưa tham gia Fanpage nào.')).not.toBeInTheDocument()
  })

  it('shows participating fanpages and registration for students', async () => {
    useAuthStore.getState().setAuth(
      {
        id: 'student-hub',
        email: 'student@student.ctu.edu.vn',
        name: 'Sinh viên',
        role: RoleEnum.STUDENT,
        createdAt: '2026-01-01',
      },
      'student-token'
    )
    vi.mocked(apiClient.get).mockImplementation((url: string) =>
      Promise.resolve(
        url === '/fanpages/my-fanpages'
          ? [{ id: 'member-page', name: 'Câu lạc bộ', role: 'MEMBER' }]
          : []
      )
    )
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <StaffFanpageHub />
        </MemoryRouter>
      </QueryClientProvider>
    )
    expect(screen.queryByRole('link', { name: 'Trang chủ' })).not.toBeInTheDocument()
    const brand = screen.getByRole('link', { name: 'Trang chủ CTU Event' })
    expect(brand).toHaveAttribute('href', '/')
    expect(within(brand).getByAltText('CTU Event - HTQL Sự Kiện')).toHaveAttribute(
      'src',
      expect.stringContaining('logo.svg')
    )
    expect(await screen.findByRole('link', { name: 'Vào làm việc Câu lạc bộ' })).toHaveAttribute(
      'href',
      '/fanpage/workspace?fanpageId=member-page'
    )
    expect(screen.getByRole('link', { name: 'Đăng ký fanpage' })).toHaveAttribute(
      'href',
      '/register/fanpage'
    )
  })

  it('handles logout when clicking logout button', async () => {
    vi.mocked(apiClient.get).mockImplementation(() => Promise.resolve([]))
    const logoutSpy = vi.spyOn(authService, 'logout').mockResolvedValue()
    useAuthStore.getState().setAuth(
      {
        id: 'usr-staff-1',
        email: 'staff@ctu.edu.vn',
        name: 'Cán bộ mẫu',
        role: RoleEnum.FANPAGE_ADMIN,
        createdAt: new Date().toISOString(),
      },
      'mock-jwt-token'
    )

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <StaffFanpageHub />
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(screen.queryByRole('button', { name: 'Đăng xuất' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mở tài khoản' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('staff@ctu.edu.vn')
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Mở tài khoản' })).toHaveFocus()
    fireEvent.click(screen.getByRole('button', { name: 'Mở tài khoản' }))
    expect(screen.getAllByRole('button', { name: 'Đăng xuất' })).toHaveLength(1)
    const logoutBtn = screen.getByRole('button', { name: 'Đăng xuất' })
    fireEvent.click(logoutBtn)

    await waitFor(() => {
      expect(logoutSpy).toHaveBeenCalled()
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
    })
  })

  it('loads invitations from /fanpage-member-invitations/me and accepts/declines via POST endpoints', async () => {
    let finishResponse: (value: object) => void = () => {}
    let joinedFanpage = false
    vi.mocked(apiClient.post)
      .mockReturnValueOnce(
        new Promise((resolve) => {
          finishResponse = resolve
        })
      )
      .mockRejectedValueOnce({ response: { data: { message: 'Chưa từ chối được lời mời.' } } })
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url === '/fanpage-member-invitations/me') {
        return Promise.resolve([
          {
            id: 9,
            fanpageId: 33,
            fanpageName: 'CLB Kỹ năng CNTT',
            fanpageAvatarUrl: 'https://cdn/fanpage.png',
            inviterName: 'Nguyễn Văn An',
            role: 'EDITOR',
            status: 'PENDING',
          },
          { id: 10, fanpageName: 'CLB Thể thao', inviterName: 'Trần Minh Anh', status: 'PENDING' },
        ])
      }
      return Promise.resolve(
        joinedFanpage ? [{ id: 33, name: 'CLB Kỹ năng CNTT', role: 'EDITOR' }] : []
      )
    })

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <StaffFanpageHub />
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(await screen.findByText('CLB Kỹ năng CNTT')).toBeInTheDocument()
    expect(screen.getByText('Nguyễn Văn An')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Lời mời đang chờ (2)' })).toBeInTheDocument()
    const firstRow = screen.getByRole('article', { name: 'CLB Kỹ năng CNTT' })
    const secondRow = screen.getByRole('article', { name: 'CLB Thể thao' })
    expect(within(firstRow).getByText('Người mời:')).toBeVisible()
    expect(within(firstRow).getByText('Biên tập viên')).toBeInTheDocument()
    expect(within(secondRow).queryByText(/Vai trò được mời/)).not.toBeInTheDocument()
    expect(apiClient.get).toHaveBeenCalledWith('/fanpage-member-invitations/me')

    const [firstInvitation, secondInvitation] = screen.getAllByRole('button', { name: 'Chấp nhận' })
    fireEvent.click(firstInvitation)
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/fanpage-member-invitations/9/accept')
      expect(firstInvitation).toBeDisabled()
    })
    expect(secondInvitation).toBeEnabled()
    fireEvent.click(within(secondRow).getByRole('button', { name: 'Từ chối' }))
    expect(await within(secondRow).findByRole('alert')).toHaveTextContent(
      'Chưa từ chối được lời mời.'
    )
    expect(within(firstRow).queryByRole('alert')).not.toBeInTheDocument()
    joinedFanpage = true
    finishResponse({})
    await waitFor(() => expect(firstRow).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { name: 'Lời mời đang chờ (1)' })).toBeInTheDocument()
    expect(
      await screen.findByRole('link', { name: 'Vào làm việc CLB Kỹ năng CNTT' })
    ).toBeInTheDocument()
    fireEvent.click(within(secondRow).getByRole('button', { name: 'Từ chối' }))
    await waitFor(() => expect(secondRow).not.toBeInTheDocument())
    expect(screen.queryByRole('heading', { name: /Lời mời đang chờ/ })).not.toBeInTheDocument()
  })
})
