import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RegisteredEventCard } from '../RegisteredEventCard'
import { HistorySearchBar } from '../HistoryFilterBar'
import { EventHistoryPage } from '@/pages/EventHistoryPage'
import { historyService } from '../../services/historyService'
import {
  formatUpcomingCountdown,
  getHistoryTabStatus,
  hasPointsBenefit,
  hasSv5tBenefit,
  sortHistoryEvents,
} from '../../utils/historyViewUtils'
import { MobilePageProvider } from '@/shared/components/layout/MobileSubpageHeader'
import type { RegisteredEventItem } from '../../types/history.types'

vi.mock('@/shared', () => ({
  apiClient: {
    get: vi.fn((url: string) => {
      if (url === '/academic-years') {
        return Promise.resolve({
          data: [{ id: 1, code: '2026-2027', isActive: true }],
        })
      }
      if (url === '/semesters') {
        return Promise.resolve({
          data: [{ id: 1, number: 1, academicYearId: 1, status: 'ONGOING' }],
        })
      }
      return Promise.resolve({ data: [] })
    }),
  },
  formatEventTitle: (value: string) => value,
}))

vi.mock('@/shared/hooks/useMediaQuery', () => ({
  useMediaQuery: () => false,
}))

beforeEach(() => {
  localStorage.clear()
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-25T08:00:00+07:00'))
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe('desktop RegisteredEventCard UI/UX improvements', () => {
  it('renders 16:9 cover image, does not duplicate dateHappen, and moves cancel into more menu beside Điểm danh', () => {
    const onOpenCancelModal = vi.fn()
    render(
      <MemoryRouter>
        <RegisteredEventCard
          event={{
            id: '1',
            eventId: 1,
            title: 'Hội thảo AI 2026',
            bannerUrl: 'https://example.com/poster.jpg',
            dateHappen: '27/11/2026',
            timeHappen: '08h00, 27/11/2026',
            startsAt: '2026-11-27T08:00:00+07:00',
            location: 'Hội trường B1',
            status: 'REGISTERED',
            allowSelfCheck: true,
            canCancel: true,
          }}
          onOpenProofModal={vi.fn()}
          onOpenCancelModal={onOpenCancelModal}
          onOpenAttendanceModal={vi.fn()}
        />
      </MemoryRouter>
    )

    const bannerImg = screen.getByRole('img', { name: 'Hội thảo AI 2026' })
    expect(bannerImg).toHaveAttribute('src', 'https://example.com/poster.jpg')
    expect(bannerImg).not.toHaveClass('group-hover:scale-[1.03]')
    expect(screen.getAllByText(/27\/11\/2026/)).toHaveLength(1)
    expect(screen.getByText('Còn 2 ngày')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Điểm danh' })).toHaveClass('h-9')

    expect(screen.queryByRole('menuitem', { name: 'Hủy đăng ký' })).not.toBeInTheDocument()
    const moreBtn = screen.getByRole('button', { name: 'Tùy chọn thêm' })
    expect(moreBtn).toHaveClass('h-9', 'w-9')

    fireEvent.click(moreBtn)
    const cancelMenuItem = screen.getByRole('menuitem', { name: 'Hủy đăng ký' })
    fireEvent.click(cancelMenuItem)
    expect(onOpenCancelModal).toHaveBeenCalledTimes(1)
  })

  it('renders Hủy đăng ký directly in footer when self-attendance is not active', () => {
    render(
      <MemoryRouter>
        <RegisteredEventCard
          event={{
            id: '1b',
            eventId: 12,
            title: 'Hội thảo Nghiên cứu',
            status: 'REGISTERED',
            allowSelfCheck: false,
            canCancel: true,
          }}
          onOpenProofModal={vi.fn()}
          onOpenCancelModal={vi.fn()}
        />
      </MemoryRouter>
    )

    expect(screen.queryByRole('button', { name: 'Tùy chọn thêm' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hủy đăng ký' })).toHaveClass('h-9', 'w-full')
  })

  it('shows uniform fallback cover and neutral location fallback when banner/location are missing', () => {
    render(
      <MemoryRouter>
        <RegisteredEventCard
          event={{
            id: '2',
            eventId: 2,
            title: 'Sinh hoạt chuyên đề',
            dateHappen: '25/11/2026',
            startsAt: '2026-11-25T14:00:00+07:00',
            status: 'REGISTERED',
          }}
          onOpenProofModal={vi.fn()}
          onOpenCancelModal={vi.fn()}
        />
      </MemoryRouter>
    )

    expect(screen.queryByRole('img', { name: 'Sinh hoạt chuyên đề' })).not.toBeInTheDocument()
    expect(screen.getByText('Chưa cập nhật địa điểm')).toBeInTheDocument()
    expect(screen.queryByText('Hội trường Rùa')).not.toBeInTheDocument()
    expect(screen.getByText('Hôm nay')).toBeInTheDocument()
  })

  it('renders CANCELLED state as static text instead of a fake button', () => {
    render(
      <MemoryRouter>
        <RegisteredEventCard
          event={{
            id: '3',
            eventId: 3,
            title: 'Sự kiện đã hủy',
            status: 'CANCELLED',
          }}
          onOpenProofModal={vi.fn()}
          onOpenCancelModal={vi.fn()}
        />
      </MemoryRouter>
    )

    const label = screen.getByText('Đã hủy đăng ký')
    expect(label.tagName).toBe('SPAN')
    expect(screen.queryByRole('button', { name: 'Đã hủy đăng ký' })).not.toBeInTheDocument()
  })
})

describe('historyViewUtils', () => {
  const now = Date.parse('2026-11-25T08:00:00+07:00')

  const upcomingSoon: RegisteredEventItem = {
    id: 'a',
    eventId: 1,
    title: 'Sắp tới gần',
    startsAt: '2026-11-26T09:00:00+07:00',
    pointsCategory: 'ĐRL: +3đ Mục II.b',
    status: 'REGISTERED',
  }
  const upcomingLater: RegisteredEventItem = {
    id: 'b',
    eventId: 2,
    title: 'Sắp tới xa',
    startsAt: '2026-12-10T09:00:00+07:00',
    criteriaSv5t: 'Đạo đức tốt',
    status: 'REGISTERED',
  }
  const pastEvent: RegisteredEventItem = {
    id: 'c',
    eventId: 3,
    title: 'Đã diễn ra',
    startsAt: '2026-10-05T09:00:00+07:00',
    benefits: ['+5đ Mục V.b', 'Tiêu chí SV5T: Tình nguyện tốt'],
    status: 'RECORDED',
  }

  it('detects ĐRL and SV5T benefits accurately', () => {
    expect(hasPointsBenefit(upcomingSoon)).toBe(true)
    expect(hasSv5tBenefit(upcomingSoon)).toBe(false)

    expect(hasPointsBenefit(upcomingLater)).toBe(false)
    expect(hasSv5tBenefit(upcomingLater)).toBe(true)

    expect(hasPointsBenefit(pastEvent)).toBe(true)
    expect(hasSv5tBenefit(pastEvent)).toBe(true)
  })

  it('formats upcoming countdown labels correctly', () => {
    expect(formatUpcomingCountdown(upcomingSoon, now)).toBe('Ngày mai')
    expect(formatUpcomingCountdown(upcomingLater, now)).toBe('Còn 15 ngày')
    expect(formatUpcomingCountdown(pastEvent, now)).toBeNull()
  })

  it('sorts events by NEWEST, OLDEST, and UPCOMING_SOON', () => {
    const items = [pastEvent, upcomingLater, upcomingSoon]

    expect(sortHistoryEvents(items, 'NEWEST', now).map((e) => e.id)).toEqual(['b', 'a', 'c'])
    expect(sortHistoryEvents(items, 'OLDEST', now).map((e) => e.id)).toEqual(['c', 'a', 'b'])
    expect(sortHistoryEvents(items, 'UPCOMING_SOON', now).map((e) => e.id)).toEqual([
      'a',
      'b',
      'c',
    ])
  })

  it('sorts NEWEST by registration timestamp before event start date while UPCOMING_SOON keeps start date order', () => {
    const laterStartRegisteredEarlier: RegisteredEventItem = {
      ...upcomingLater,
      id: 'reg-earlier',
      startsAt: '2026-12-25T14:00:00+07:00',
      regDate: '2026-11-20T09:00:00+07:00',
    }
    const soonerStartRegisteredLatest: RegisteredEventItem = {
      ...upcomingSoon,
      id: 'reg-latest',
      startsAt: '2026-12-01T14:00:00+07:00',
      regDate: '2026-11-25T07:55:00+07:00',
    }
    const middleRegistered: RegisteredEventItem = {
      ...pastEvent,
      id: 'reg-mid',
      startsAt: '2026-12-10T14:00:00+07:00',
      regDate: '2026-11-22T09:00:00+07:00',
    }
    const items = [laterStartRegisteredEarlier, middleRegistered, soonerStartRegisteredLatest]

    expect(sortHistoryEvents(items, 'NEWEST', now).map((e) => e.id)).toEqual([
      'reg-latest',
      'reg-mid',
      'reg-earlier',
    ])
    expect(sortHistoryEvents(items, 'OLDEST', now).map((e) => e.id)).toEqual([
      'reg-earlier',
      'reg-mid',
      'reg-latest',
    ])
    expect(sortHistoryEvents(items, 'UPCOMING_SOON', now).map((e) => e.id)).toEqual([
      'reg-latest',
      'reg-mid',
      'reg-earlier',
    ])
  })

  it('puts the most recently registered event first under NEWEST even with an earlier startsAt', () => {
    const items: RegisteredEventItem[] = [
      {
        id: 'reg-earlier-later-event',
        eventId: 10,
        title: 'Đăng ký trước, diễn ra sau',
        startsAt: '2026-12-25T14:00:00+07:00',
        regDate: '2026-12-01T10:00:00+07:00',
        status: 'REGISTERED',
      },
      {
        id: 'reg-latest-earlier-event',
        eventId: 11,
        title: 'Vừa mới đăng ký',
        startsAt: '2026-12-12T14:00:00+07:00',
        regDate: '2026-12-06T23:00:00+07:00',
        status: 'REGISTERED',
      },
    ]

    expect(sortHistoryEvents(items, 'NEWEST', now).map((e) => e.id)).toEqual([
      'reg-latest-earlier-event',
      'reg-earlier-later-event',
    ])
    expect(sortHistoryEvents(items, 'OLDEST', now).map((e) => e.id)).toEqual([
      'reg-earlier-later-event',
      'reg-latest-earlier-event',
    ])
    expect(sortHistoryEvents(items, 'UPCOMING_SOON', now).map((e) => e.id)).toEqual([
      'reg-latest-earlier-event',
      'reg-earlier-later-event',
    ])
  })

  it('maps all 9 backend RegistrationStatusEnum values into 5 exhaustive tab buckets', () => {
    const cases: { item: RegisteredEventItem; expected: ReturnType<typeof getHistoryTabStatus> }[] = [
      {
        item: { id: '1', eventId: 1, status: 'REGISTERED', startsAt: '2026-11-26T08:00:00+07:00' },
        expected: 'UPCOMING',
      },
      {
        item: { id: '2', eventId: 2, status: 'REGISTERED', startsAt: '2026-11-25T07:00:00+07:00' },
        expected: 'PROCESSING',
      },
      { item: { id: '3', eventId: 3, status: 'CHECKED_IN' }, expected: 'PROCESSING' },
      { item: { id: '4', eventId: 4, status: 'SELF_CHECKED_IN' }, expected: 'PROCESSING' },
      { item: { id: '5', eventId: 5, status: 'SPENDING_CONFIRM' }, expected: 'PROCESSING' },
      { item: { id: '6', eventId: 6, status: 'CONFIRMED' }, expected: 'PROCESSING' },
      { item: { id: '7', eventId: 7, status: 'COMPLETED' }, expected: 'PROCESSING' },
      { item: { id: '8', eventId: 8, status: 'RECORDED' }, expected: 'COMPLETED' },
      { item: { id: '9', eventId: 9, status: 'ABSENT' }, expected: 'ABSENT' },
      { item: { id: '10', eventId: 10, status: 'CANCELLED' }, expected: 'CANCELLED' },
    ]

    const bucketCounts: Record<string, number> = {
      UPCOMING: 0,
      PROCESSING: 0,
      COMPLETED: 0,
      ABSENT: 0,
      CANCELLED: 0,
    }

    for (const c of cases) {
      const bucket = getHistoryTabStatus(c.item, now)
      expect(bucket).toBe(c.expected)
      bucketCounts[bucket] += 1
    }

    const total = Object.values(bucketCounts).reduce((acc, n) => acc + n, 0)
    expect(total).toBe(cases.length)
  })
})

describe('HistorySearchBar quick benefit filter & desktop EventHistoryPage', () => {
  it('opens quick benefit filter popover and emits selected filter', () => {
    const onBenefitFilterChange = vi.fn()
    render(
      <HistorySearchBar
        searchTerm=""
        onSearchChange={vi.fn()}
        benefitFilter="ALL"
        onBenefitFilterChange={onBenefitFilterChange}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /Bộ lọc/ }))
    expect(screen.getByRole('dialog', { name: 'Lọc theo quyền lợi' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Có điểm rèn luyện (ĐRL)' }))
    expect(onBenefitFilterChange).toHaveBeenCalledWith('POINTS')
  })

  it('filters desktop Grid events by benefit filter and clears active filter chip', async () => {
    localStorage.setItem('ctu_history_view_mode', 'GRID')
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    })

    vi.spyOn(historyService, 'getMyHistory').mockResolvedValue([
      {
        id: '10',
        eventId: 10,
        title: 'Chiến dịch Mùa hè xanh',
        startsAt: '2026-11-28T08:00:00+07:00',
        pointsCategory: 'ĐRL: +5đ Mục V.b',
        status: 'COMPLETED',
        checkInAt: '2026-11-28T08:05:00+07:00',
      },
      {
        id: '11',
        eventId: 11,
        title: 'Tọa đàm Kỹ năng mềm',
        startsAt: '2026-11-30T08:00:00+07:00',
        criteriaSv5t: 'Tiêu chí Học tập tốt',
        status: 'REGISTERED',
      },
    ] as RegisteredEventItem[])

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <MobilePageProvider>
            <EventHistoryPage />
          </MobilePageProvider>
        </MemoryRouter>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Chiến dịch Mùa hè xanh')).toBeInTheDocument()
      expect(screen.getByText('Tọa đàm Kỹ năng mềm')).toBeInTheDocument()
    })

    expect(screen.getByLabelText('Sắp xếp sự kiện')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Bộ lọc/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Chưa điểm danh' }))
    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }))

    expect(screen.queryByText('Chiến dịch Mùa hè xanh')).not.toBeInTheDocument()
    expect(screen.getByText('Tọa đàm Kỹ năng mềm')).toBeInTheDocument()
    expect(screen.getByText('1 sự kiện')).toBeInTheDocument()

    // Clear active chip
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ lọc: Chưa điểm danh' }))
    expect(screen.getByText('Chiến dịch Mùa hè xanh')).toBeInTheDocument()
    expect(screen.getByText('2 sự kiện')).toBeInTheDocument()
  })
})
