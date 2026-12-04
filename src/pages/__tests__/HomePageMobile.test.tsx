import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/features/auth'
import type { Event } from '@/features/events'
import { HomePage } from '../HomePage'

vi.mock('@/features/events/components/StudentLeftSidebar', () => ({
  StudentLeftSidebar: () => null,
}))
vi.mock('@/features/events/components/StudentRightSidebar', () => ({
  StudentRightSidebar: () => null,
}))

// Mock useMediaQuery to simulate mobile (< 768px)
let mockIsMobile = true
vi.mock('@/shared/hooks/useMediaQuery', () => ({
  useMediaQuery: vi.fn(() => mockIsMobile),
}))

const sampleEvents: Event[] = [
  {
    id: '1',
    title: 'Hội thảo Công nghệ Web 2026',
    description: 'Tìm hiểu về AI và React',
    category: 'WORKSHOP',
    eventTypeId: 2,
    status: 'PUBLISHED',
    startTime: '2027-01-15T08:00:00',
    endTime: '2027-01-15T10:00:00',
    location: { type: 'OFFLINE', address: 'Hội trường A' },
    capacity: 100,
    registeredCount: 20,
    price: 0,
    organizerId: '10',
    organizerName: 'CLB Tin học',
    isFollowed: true,
    pointsReward: '+5 ĐRL',
    isModerationRequired: false,
    createdAt: '2026-11-15T08:00:00',
    updatedAt: '2026-11-15T08:00:00',
  },
  {
    id: '2',
    title: 'Giải Bóng đá Sinh viên',
    description: 'Hoạt động thể thao thường niên',
    category: 'SPORTS',
    eventTypeId: 5,
    status: 'PUBLISHED',
    startTime: '2027-02-10T08:00:00',
    endTime: '2027-02-10T11:00:00',
    location: { type: 'OFFLINE', address: 'Sân vận động' },
    capacity: 200,
    registeredCount: 50,
    price: 0,
    organizerId: '20',
    organizerName: 'Đoàn Thanh niên',
    isFollowed: false,
    pointsReward: undefined,
    isModerationRequired: false,
    createdAt: '2026-11-15T08:00:00',
    updatedAt: '2026-11-15T08:00:00',
  },
]

function renderMobileHome() {
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false, retry: false } } })
  client.setQueryData(['event-filter-options'], {
    academicYears: [],
    semesters: [],
    eventTypes: [
      { id: 2, label: 'Workshop' },
      { id: 5, label: 'Thể thao' },
    ],
    fanpages: [],
    criterias: [],
    pointCategories: [],
  })
  client.setQueryData(['events', 'feed', 'PUBLISHED'], sampleEvents)
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('HomePage on Mobile (< 768px)', () => {
  beforeEach(() => {
    mockIsMobile = true
    localStorage.removeItem('student-home-view')
    useAuthStore.setState({ isAuthenticated: false, user: null })
  })

  afterEach(() => {
    localStorage.removeItem('student-home-view')
  })

  it('renders feed tabs (Khám phá / Đang theo dõi) and filter button next to each other without inline search bar or view switcher', () => {
    renderMobileHome()

    const feedTabs = screen.getByRole('group', { name: 'Nguồn bài viết' })
    expect(feedTabs).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Khám phá' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Đang theo dõi' })).toHaveAttribute(
      'aria-pressed',
      'false'
    )

    // Inline search bar and view mode switcher should NOT exist on mobile
    expect(screen.queryByPlaceholderText('Tìm kiếm sự kiện, CLB...')).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Kiểu hiển thị sự kiện' })).not.toBeInTheDocument()

    // Filter button is right next to feed tabs and shows label on mobile
    const filterBtn = screen.getByRole('button', { name: 'Bộ lọc sự kiện' })
    expect(filterBtn).toBeInTheDocument()
    expect(filterBtn).toHaveTextContent('Bộ lọc')
  })

  it('always renders post cards on mobile even when localStorage has "list" mode', () => {
    localStorage.setItem('student-home-view', 'list')
    renderMobileHome()

    // In post card mode, full descriptions are rendered
    expect(screen.getByText('Hội thảo Công nghệ Web 2026')).toBeInTheDocument()
    expect(screen.getByText('Tìm hiểu về AI và React')).toBeInTheDocument()
    expect(screen.getByText('Giải Bóng đá Sinh viên')).toBeInTheDocument()
    expect(screen.getByText('Hoạt động thể thao thường niên')).toBeInTheDocument()
  })

  it('switches between Khám phá and Đang theo dõi tabs on mobile', () => {
    renderMobileHome()

    expect(screen.getByText('Hội thảo Công nghệ Web 2026')).toBeInTheDocument()
    expect(screen.getByText('Giải Bóng đá Sinh viên')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Đang theo dõi' }))
    expect(screen.getByText('Hội thảo Công nghệ Web 2026')).toBeInTheDocument()
    expect(screen.queryByText('Giải Bóng đá Sinh viên')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Khám phá' }))
    expect(screen.getByText('Hội thảo Công nghệ Web 2026')).toBeInTheDocument()
    expect(screen.getByText('Giải Bóng đá Sinh viên')).toBeInTheDocument()
  })

  it('opens the bottom sheet without source tabs and applies event types', () => {
    renderMobileHome()

    const filterBtn = screen.getByRole('button', { name: 'Bộ lọc sự kiện' })
    fireEvent.click(filterBtn)

    expect(screen.queryByText('Nguồn sự kiện & Phân loại')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Workshop' }))

    // Apply the draft filters
    const applyBtn = screen.getByRole('button', { name: /Áp dụng/ })
    fireEvent.click(applyBtn)

    // Only the selected event type should be visible.
    expect(screen.getByText('Hội thảo Công nghệ Web 2026')).toBeInTheDocument()
    expect(screen.queryByText('Giải Bóng đá Sinh viên')).not.toBeInTheDocument()

    // Active filter badge count on filter button
    expect(filterBtn).toHaveTextContent('1')
  })

  it('combines tab and filter conditions, displays empty state and clear filters button when nothing matches', () => {
    renderMobileHome()

    fireEvent.click(screen.getByRole('button', { name: 'Đang theo dõi' }))
    fireEvent.click(screen.getByRole('button', { name: 'Bộ lọc sự kiện' }))
    fireEvent.click(screen.getByRole('button', { name: 'Thể thao' }))
    fireEvent.click(screen.getByRole('button', { name: /Áp dụng/ }))

    expect(screen.getByText('Không có sự kiện phù hợp')).toBeInTheDocument()
    const clearFiltersBtn = screen.getByRole('button', { name: 'Xóa bộ lọc' })
    expect(clearFiltersBtn).toBeInTheDocument()

    fireEvent.click(clearFiltersBtn)
    expect(screen.getByText('Hội thảo Công nghệ Web 2026')).toBeInTheDocument()
  })
})
