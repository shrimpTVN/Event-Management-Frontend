import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Navbar } from '../Navbar'
import { useAuthStore } from '@/features/auth'
import * as notificationsModule from '@/features/notifications'

vi.mock('@/shared/hooks/useMediaQuery', () => ({
  useMediaQuery: () => false,
}))

vi.mock('@/features/events', () => ({
  NavbarSearchAutocomplete: () => <div data-testid="search-autocomplete" />,
}))

vi.mock('../StudentNavigationDrawer', () => ({
  StudentNavigationDrawer: () => null,
}))

vi.mock('@/features/notifications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/notifications')>()
  return {
    ...actual,
    useNotificationStream: vi.fn(),
    useUnreadNotificationCount: vi.fn(),
  }
})

describe('Navbar notification unread badge', () => {
  let queryClient: QueryClient

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        id: '1',
        email: 'loc@student.ctu.edu.vn',
        name: 'Đoàn Tài Lộc',
        role: 'STUDENT',
      } as any,
    })
    vi.clearAllMocks()
  })

  it('shows no unread badge when unreadNotificationsCount is 0', () => {
    vi.mocked(notificationsModule.useUnreadNotificationCount).mockReturnValue({
      data: 0,
    } as any)

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </QueryClientProvider>
    )

    const bell = screen.getByRole('button', { name: /^Thông báo/ })
    expect(bell).toHaveAttribute('aria-label', 'Thông báo ')
    expect(screen.queryByText('1')).not.toBeInTheDocument()
  })

  it('shows the exact unreadNotificationsCount from the notifications API', () => {
    vi.mocked(notificationsModule.useUnreadNotificationCount).mockReturnValue({
      data: 2,
    } as any)

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(screen.getByRole('button', { name: 'Thông báo (2 chưa đọc)' })).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
  })
})
