import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RoleEnum, useAuthStore } from '@/features/auth'
import { FanpageAdminTopNav } from '../FanpageAdminTopNav'
import { FanpageAdminLayout } from '../FanpageAdminLayout'
import type { FanpageSummary } from '../../types/fanpageAdmin.types'

function renderTopNav(props: React.ComponentProps<typeof FanpageAdminTopNav>) {
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false, retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <FanpageAdminTopNav {...props} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('FanpageAdminTopNav logo navigation', () => {
  beforeEach(() => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        id: '2',
        email: 'organizer@ctu.edu.vn',
        name: 'Nguyễn Minh Anh',
        role: RoleEnum.FANPAGE_ADMIN,
        createdAt: '2026-01-01T00:00:00Z',
      },
    })
  })

  it('links logo to /fanpage/admin for fanpage admins and invokes onLogoClick', () => {
    const onLogoClick = vi.fn()
    renderTopNav({
      currentFanpageId: '1',
      currentFanpageRole: 'Quản trị viên',
      onLogoClick,
    })

    const logoLink = screen.getByRole('link', { name: 'CTU Event - HTQL Sự Kiện' })
    expect(logoLink).toHaveAttribute('href', '/fanpage/admin')

    fireEvent.click(logoLink)
    expect(onLogoClick).toHaveBeenCalledTimes(1)
  })

  it('links logo to /fanpage/workspace for student collaborators', () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        id: '10',
        email: 'member@student.ctu.edu.vn',
        name: 'Sinh viên CTV',
        role: RoleEnum.STUDENT,
        createdAt: '2026-01-01T00:00:00Z',
      },
    })

    renderTopNav({
      currentFanpageId: '7',
      currentFanpageRole: 'Cộng tác viên',
    })

    const logoLink = screen.getByRole('link', { name: 'CTU Event - HTQL Sự Kiện' })
    expect(logoLink).toHaveAttribute('href', '/fanpage/workspace')
  })

  it('uses /fanpage/workspace and hides admin bell when staff user is a collaborator on the fanpage', () => {
    renderTopNav({
      currentFanpageId: '7',
      currentFanpageRole: 'Cộng tác viên',
    })

    const logoLink = screen.getByRole('link', { name: 'CTU Event - HTQL Sự Kiện' })
    expect(logoLink).toHaveAttribute('href', '/fanpage/workspace')
    expect(screen.queryByRole('button', { name: /Thông báo/ })).not.toBeInTheDocument()
  })

  it('moves the header avatar into the mobile drawer menu without inner sidebar borders', () => {
    const originalMatchMedia = window.matchMedia
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('767px'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    })

    try {
      const client = new QueryClient({
        defaultOptions: { queries: { enabled: false, retry: false } },
      })
      const fp: FanpageSummary = {
        id: '1',
        name: 'Đoàn Trường CNTT',
        fullName: 'Đoàn Trường CNTT',
        role: 'Quản trị viên',
        isVerified: true,
        email: '',
        phone: '',
        address: '',
        followersCount: 10,
        eventsCount: 2,
        description: '',
      }
      render(
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <FanpageAdminLayout
              currentFanpage={fp}
              availableFanpages={[fp]}
              onSelectFanpage={vi.fn()}
            >
              <div>Nội dung</div>
            </FanpageAdminLayout>
          </MemoryRouter>
        </QueryClientProvider>
      )

      const logoLink = screen.getByRole('link', { name: 'CTU Event - HTQL Sự Kiện' })
      expect(logoLink.className.split(/\s+/)).not.toContain('hidden')
      expect(screen.queryByRole('button', { name: /Chuyển fanpage, đang quản lý/ })).not.toBeInTheDocument()

      const headerAvatarBtn = screen.getByRole('button', { name: 'Tài khoản cá nhân' })
      expect(headerAvatarBtn.closest('.hidden.md\\:block')).not.toBeNull()

      fireEvent.click(screen.getByRole('button', { name: 'Toggle menu' }))
      expect(screen.getByRole('button', { name: 'Xem hồ sơ Nguyễn Minh Anh' })).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: 'Chuyển tài khoản hoặc fanpage' })
      ).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument()
      expect(screen.getByRole('dialog').querySelector('.w-\\[248px\\]')).toBeNull()
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: originalMatchMedia,
      })
    }
  })
})
