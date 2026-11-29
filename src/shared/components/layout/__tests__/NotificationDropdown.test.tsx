import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NotificationDropdown } from '../NotificationDropdown'
import { fanpageService } from '@/features/fanpage/services/fanpageService'
import { notificationService } from '@/features/notifications/services/notificationService'
import { normalizeNotification } from '@/features/notifications/notificationPath'
import { useAuthStore } from '@/features/auth/store/authStore'

vi.mock('@/features/fanpage/services/fanpageService', () => ({
  fanpageService: {
    getMyInvitations: vi.fn(),
    acceptInvitation: vi.fn(),
    declineInvitation: vi.fn(),
  },
}))

vi.mock('@/features/notifications/services/notificationService', () => ({
  notificationService: {
    getMyNotifications: vi.fn(),
    getUnreadCount: vi.fn().mockResolvedValue(0),
    markAsRead: vi.fn().mockResolvedValue(undefined),
    markAllAsRead: vi.fn().mockResolvedValue(undefined),
  },
}))

vi.mock('@/features/notifications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/notifications')>()
  return {
    ...actual,
    useNotificationStream: vi.fn(),
  }
})

describe('NotificationDropdown', () => {
  let queryClient: QueryClient

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    useAuthStore.setState({
      user: {
        id: '115',
        email: 'locb2303827@student.ctu.edu.vn',
        name: 'Đoàn Tài Lộc',
        role: 'STUDENT',
      } as any,
    })
    vi.clearAllMocks()
    vi.mocked(notificationService.getMyNotifications).mockResolvedValue({
      content: [],
      totalElements: 0,
      totalPages: 1,
      size: 20,
      number: 0,
      last: true,
      first: true,
      empty: true,
    })
    vi.mocked(notificationService.getUnreadCount).mockResolvedValue(0)
    vi.mocked(notificationService.markAsRead).mockResolvedValue(undefined)
    vi.mocked(notificationService.markAllAsRead).mockResolvedValue(undefined)
    vi.mocked(fanpageService.getMyInvitations).mockResolvedValue([
      {
        id: 1,
        fanpageId: 10,
        fanpageName: 'Đoàn Trường CNTT & TT',
        inviterName: 'Nguyễn Minh Anh',
        userFirstName: 'Minh Anh',
        userLastName: 'Nguyễn',
        status: 'PENDING',
        createdAt: '2026-11-05T13:00:00Z',
      },
    ])
  })

  it('renders real fanpage invitation for student', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <NotificationDropdown isOpen={true} onClose={vi.fn()} />
        </MemoryRouter>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText(/Nguyễn Minh Anh/i)).toBeInTheDocument()
      expect(screen.getByText(/Đoàn Trường CNTT & TT/i)).toBeInTheDocument()
      expect(screen.getByText('Chấp nhận')).toBeInTheDocument()
      expect(screen.getByText('Từ chối')).toBeInTheDocument()
    })
  })

  it('calls acceptInvitation when student clicks Chấp nhận', async () => {
    vi.mocked(fanpageService.acceptInvitation).mockResolvedValue(undefined)
    const onAccepted = vi.fn()

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <NotificationDropdown
            isOpen={true}
            onClose={vi.fn()}
            onAccepted={onAccepted}
          />
        </MemoryRouter>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Chấp nhận')).toBeInTheDocument()
    })

    const acceptBtn = screen.getByText('Chấp nhận')
    fireEvent.click(acceptBtn)

    await waitFor(() => {
      expect(fanpageService.acceptInvitation).toHaveBeenCalledWith(1)
      expect(onAccepted).toHaveBeenCalledWith('Đoàn Trường CNTT & TT')
    })
  })

  it('navigates to /events/:id for EVENT_CREATED with numeric url and to /fanpage/:id when clicking invitation row', async () => {
    const LocationDisplay = () => {
      const location = useLocation()
      return <div data-testid="current-path">{location.pathname + location.search}</div>
    }

    vi.mocked(notificationService.getMyNotifications).mockResolvedValue({
      content: [
        normalizeNotification({
          id: 99,
          type: 'EVENT_CREATED',
          title: '',
          message: 'A new event has been created for the fanpage you are following: "Workshop AI".',
          url: '42',
          status: 'UNREAD',
          createdAt: '2026-11-29T10:00:00Z',
        }),
      ],
      totalElements: 1,
      totalPages: 1,
      size: 20,
      number: 0,
      last: true,
      first: true,
      empty: false,
    })

    const onClose = vi.fn()
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <LocationDisplay />
          <NotificationDropdown isOpen={true} onClose={onClose} />
        </MemoryRouter>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText(/Workshop AI/i)).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText(/Workshop AI/i))
    expect(screen.getByTestId('current-path')).toHaveTextContent('/events/42')
    expect(onClose).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByText(/Đoàn Trường CNTT & TT/i))
    expect(screen.getByTestId('current-path')).toHaveTextContent('/fanpage/10')
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
