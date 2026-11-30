import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SearchPage } from '../SearchPage'
import { eventService } from '@/features/events'

vi.mock('@/features/fanpage/services/fanpageSearchService', () => ({
  fanpageSearchService: { search: vi.fn().mockResolvedValue([]) },
}))

const mockNavigate = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

vi.mock('@/features/events', async () => {
  const actual = await vi.importActual('@/features/events')
  return {
    ...actual,
    eventService: {
      getEvents: vi.fn(),
    },
    StudentLeftSidebar: () => <div data-testid="left-sidebar" />,
    StudentRightSidebar: () => <div data-testid="right-sidebar" />,
  }
})

describe('SearchPage', () => {
  let queryClient: QueryClient

  beforeEach(() => {
    vi.clearAllMocks()
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    queryClient.setQueryData(['event-filter-options'], {
      academicYears: [],
      semesters: [{ id: 1, label: 'Học kỳ 1' }],
      eventTypes: [],
      fanpages: [],
      pointCategories: [],
      criterias: [],
    })
  })

  const UrlEcho = () => <output aria-label="URL">{useLocation().search}</output>

  const renderPage = (initialEntries = ['/search?keyword=Workshop&semesterId=1']) =>
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={initialEntries}>
          <UrlEcho />
          <SearchPage />
        </MemoryRouter>
      </QueryClientProvider>
    )

  it('renders search page with active filter chips, keyword highlight, and matching results count', async () => {
    const mockEvents = [
      {
        id: 'ev-1',
        title: 'Workshop Lập trình Web Hiện Đại',
        description: 'Chi tiết workshop...',
        organizerId: '1',
        organizerName: 'Đoàn Trường CNTT & TT',
        status: 'PUBLISHED',
        semesterId: 1,
        startTime: '2026-10-10T08:00:00',
        endTime: '2026-10-10T10:00:00',
        location: { type: 'OFFLINE', address: 'Lab 1' },
      },
    ]
    vi.mocked(eventService.getEvents).mockResolvedValueOnce(mockEvents as any)

    const { container } = renderPage()

    // Accessible heading and active filter chips
    expect(screen.getByRole('heading', { name: /Kết quả cho: Workshop/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bỏ lọc: Học kỳ 1' })).toBeInTheDocument()
    expect(
      await screen.findByRole('link', { name: 'Workshop Lập trình Web Hiện Đại' })
    ).toBeInTheDocument()
    expect(container.querySelector('mark')).toHaveTextContent('Workshop')
    expect(screen.queryByText('Chi tiết workshop...')).not.toBeInTheDocument()
  })

  it('renders empty state when no events match the search query', async () => {
    vi.mocked(eventService.getEvents).mockResolvedValueOnce([])

    renderPage(['/search?keyword=XYZKhôngCóSựKiệnNào'])

    expect(await screen.findByText('Không tìm thấy sự kiện phù hợp')).toBeInTheDocument()
    expect(screen.getByText('Về trang chủ')).toBeInTheDocument()
  })

  it('shows partial-result alert when some event statuses fail while displaying available events', async () => {
    const partialList: any = [
      {
        id: 'ev-partial',
        title: 'Sự kiện tải được một phần',
        description: 'Mô tả',
        organizerId: '1',
        organizerName: 'CLB',
        status: 'PUBLISHED',
        startTime: '2026-10-10T08:00:00',
        endTime: '2026-10-10T10:00:00',
        location: { type: 'OFFLINE', address: 'Lab 1' },
      },
    ]
    Object.defineProperty(partialList, '__failedStatuses', {
      value: ['CLOSED'],
      enumerable: false,
    })
    vi.mocked(eventService.getEvents).mockResolvedValueOnce(partialList)

    renderPage(['/search?keyword=Sự%20kiện&tab=events'])

    expect(await screen.findByRole('link', { name: 'Sự kiện tải được một phần' })).toBeInTheDocument()
    expect(
      screen.getByText(/Một số trạng thái sự kiện không tải được/i)
    ).toBeInTheDocument()
  })

  it('supports sorting with the Sắp xếp prefix without quick filter chips', async () => {
    vi.mocked(eventService.getEvents).mockResolvedValue([
      {
        id: 'ev-late',
        title: 'Sự kiện muộn',
        organizerId: '1',
        organizerName: 'CLB',
        status: 'PUBLISHED',
        startTime: '2026-12-20T08:00:00',
        endTime: '2026-12-20T10:00:00',
        location: { type: 'OFFLINE', address: 'Lab 1' },
      },
      {
        id: 'ev-soon',
        title: 'Sự kiện sớm',
        organizerId: '1',
        organizerName: 'CLB',
        status: 'PUBLISHED',
        startTime: '2026-12-02T08:00:00',
        endTime: '2026-12-02T10:00:00',
        location: { type: 'OFFLINE', address: 'Lab 2' },
      },
    ] as any)

    renderPage(['/search?keyword=Sự%20kiện&tab=events'])
    expect(await screen.findByRole('link', { name: 'Sự kiện sớm' })).toBeInTheDocument()
    expect(screen.getByText('Sắp xếp:')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Đang mở đăng ký' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Có ĐRL' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Có SV5T' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('combobox', { name: 'Sắp xếp sự kiện' }))
    fireEvent.click(screen.getByRole('option', { name: 'Sắp diễn ra' }))

    const links = screen
      .getAllByRole('link')
      .filter((el) => el.getAttribute('href')?.startsWith('/events/'))
      .map((el) => el.textContent)
    expect(links.indexOf('Sự kiện sớm')).toBeLessThan(links.indexOf('Sự kiện muộn'))
  })

  it('highlights location matches and shows highlighted description snippet when keyword is only in description', async () => {
    vi.mocked(eventService.getEvents).mockResolvedValueOnce([
      {
        id: 'ev-loc',
        title: 'English Speaking Arena',
        description: 'Cuộc thi nói tiếng Anh tại hội thảo chuyên đề.',
        organizerId: '1',
        organizerName: 'CLB Tiếng Anh',
        status: 'PUBLISHED',
        startTime: '2026-12-04T12:30:00',
        endTime: '2026-12-04T15:30:00',
        location: { type: 'OFFLINE', address: 'Phòng Hội thảo Tầng 2 - Trung tâm Học liệu ĐHCT' },
      },
      {
        id: 'ev-desc',
        title: 'Ngày hội Kết nối Sinh viên',
        description: 'Chương trình gồm tọa đàm và hội thảo kỹ năng nghề nghiệp dành cho tân sinh viên.',
        organizerId: '2',
        organizerName: 'Đoàn Trường Kinh tế',
        status: 'PUBLISHED',
        startTime: '2026-12-06T08:00:00',
        endTime: '2026-12-06T11:00:00',
        location: { type: 'OFFLINE', address: 'Hội trường Rùa' },
      },
    ] as any)

    const { container } = renderPage(['/search?keyword=hội%20thảo&tab=events'])

    expect(await screen.findByRole('link', { name: 'English Speaking Arena' })).toBeInTheDocument()
    expect(screen.queryByText(/Cuộc thi nói tiếng Anh/)).not.toBeInTheDocument()
    expect(screen.getByText(/kỹ năng nghề nghiệp/)).toBeInTheDocument()

    const marks = Array.from(container.querySelectorAll('mark')).map((el) => el.textContent)
    expect(marks).toContain('Hội thảo')
    expect(marks).toContain('hội thảo')
  })
})
