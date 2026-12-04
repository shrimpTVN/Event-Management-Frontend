import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { FanpageEventListView } from '../FanpageEventListView'
import { eventFilterOptionsService } from '@/features/events'
import type { AdminEvent } from '../../types/fanpageAdmin.types'
import { fanpageAdminService } from '../../services/fanpageAdminService'

const renderWithQueryClient = (ui: React.ReactElement) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

const mockEvents: AdminEvent[] = [
  {
    id: '4',
    code: 'EVT-0004',
    name: 'Workshop: Kỹ năng viết CV và phỏng vấn thành công',
    description: 'Chi tiết workshop',
    eventTypeId: 1,
    eventTypeName: 'Workshop',
    fanpageId: '1',
    organizerName: 'Đoàn Trường CNTT & TT',
    dateStart: '2026-10-08',
    dateEnd: '2026-10-08',
    timeStart: '07:00',
    timeEnd: '11:00',
    format: 'OFFLINE',
    location: 'Phòng Lab 3, Trường CNTT&TT',
    capacity: 80,
    registeredCount: 45,
    checkedInCount: 30,
    status: 'PUBLISHED',
    bannerUrl: '',
    requiresApproval: false,
    attendanceMethod: 'MANUAL',
    attendanceSessionType: 'BOTH',
    autoEmail: true,
    isPublic: true,
    trainingPoints: 3,
    trainingPointCategoryName: 'Đạo đức',
    trainingPointCategoryCode: 'I.a',
    sv5tCriteriaName: 'Tiêu chuẩn Hội nhập tốt',
    hasCertificate: false,
    tags: [],
    createdAt: '2026-10-01',
  },
  {
    id: '2',
    code: 'EVT-0002',
    name: 'Sự kiện chiếu phim gây quỹ',
    description: 'Xem phim gây quỹ',
    eventTypeId: 2,
    eventTypeName: 'Volunteer',
    fanpageId: '1',
    organizerName: 'Đoàn Trường CNTT & TT',
    dateStart: '2026-09-22',
    dateEnd: '2026-09-22',
    timeStart: '18:00',
    timeEnd: '21:00',
    format: 'OFFLINE',
    location: 'Hội trường Rùa',
    capacity: 500,
    registeredCount: 300,
    checkedInCount: 280,
    status: 'CLOSED',
    bannerUrl: '',
    requiresApproval: false,
    attendanceMethod: 'MANUAL',
    attendanceSessionType: 'BOTH',
    autoEmail: true,
    isPublic: true,
    trainingPoints: 3,
    trainingPointCategoryName: 'Tình nguyện',
    trainingPointCategoryCode: 'III.b',
    sv5tCriteriaName: 'Tiêu chuẩn Tình nguyện tốt',
    hasCertificate: false,
    tags: [],
    createdAt: '2026-09-15',
  },
]

describe('FanpageEventListView Redesign', () => {
  afterEach(() => vi.restoreAllMocks())
  it('provides a management link that supports a new tab and opens the event once on a normal click', () => {
    const onEventClick = vi.fn()
    renderWithQueryClient(<FanpageEventListView events={mockEvents} onEventClick={onEventClick} />)
    const title = screen.getByRole('link', { name: mockEvents[0].name })
    expect(title).toHaveAttribute(
      'href',
      '/fanpage/workspace?fanpageId=1&tab=event-detail&eventId=4'
    )
    fireEvent.click(title)
    expect(onEventClick).toHaveBeenCalledExactlyOnceWith('4')
  })
  it('keeps the draft edit action and uses icon-only details for finished events', () => {
    const onEditClick = vi.fn()
    const onEventClick = vi.fn()
    const [base] = mockEvents
    const draft = { ...base, id: 'draft', status: 'DRAFT' as const }
    renderWithQueryClient(
      <FanpageEventListView
        events={[
          draft,
          { ...base, id: 'running', startsAt: '2020-01-01T00:00:00Z', endsAt: null },
          { ...base, id: 'done', status: 'COMPLETED' },
        ]}
        onEditClick={onEditClick}
        onEventClick={onEventClick}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục chỉnh sửa' }))
    expect(onEditClick).toHaveBeenCalledWith(draft)
    expect(screen.queryByRole('button', { name: 'Điểm danh' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Đã kết thúc/ }))
    expect(screen.queryByRole('button', { name: 'Chỉnh sửa sự kiện' })).not.toBeInTheDocument()
    const details = screen.getByRole('button', { name: 'Xem chi tiết sự kiện' })
    expect(details.textContent).toBe('')
    fireEvent.click(details)
    expect(onEventClick).toHaveBeenCalledWith('done')
  })
  it('uses the six agreed tabs and keeps expired future events only in All', () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-25T10:00:00+07:00'))
    vi.spyOn(fanpageAdminService, 'getEventRegisteredCount').mockResolvedValue(10)
    const base = {
      ...mockEvents[0],
      startsAt: '2026-11-26T08:00:00+07:00',
      endsAt: null,
      dateOpen: '2026-11-20T00:00:00+07:00',
      dateClose: '2026-11-25T11:00:00+07:00',
    }
    renderWithQueryClient(
      <FanpageEventListView
        events={[
          { ...base, id: 'open', name: 'Còn nhận đăng ký' },
          {
            ...base,
            id: 'waiting',
            name: 'Hết hạn nhưng chưa diễn ra',
            dateClose: '2026-11-25T09:00:00+07:00',
          },
          {
            ...base,
            id: 'running',
            name: 'Sự kiện đang diễn ra',
            startsAt: '2026-11-25T09:00:00+07:00',
            endsAt: '2026-11-25T11:00:00+07:00',
          },
          { ...base, id: 'ended', name: 'Sự kiện kết thúc', status: 'COMPLETED' },
          { ...base, id: 'cancelled', name: 'Sự kiện bị hủy', status: 'CANCELLED' },
          { ...base, id: 'draft', name: 'Sự kiện nháp', status: 'DRAFT' },
        ]}
      />
    )
    expect(screen.getByRole('button', { name: /Tất cả/ })).toHaveTextContent('(6)')
    expect(screen.queryByRole('button', { name: /Sắp diễn ra|Chờ chốt/ })).not.toBeInTheDocument()
    expect(screen.getAllByText('Chờ diễn ra').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Đã đóng đăng ký').length).toBeGreaterThan(0)
    for (const [tab, title] of [
      ['Đang mở đăng ký', 'Còn nhận đăng ký'],
      ['Đang diễn ra', 'Sự kiện đang diễn ra'],
      ['Đã kết thúc', 'Sự kiện kết thúc'],
      ['Đã hủy', 'Sự kiện bị hủy'],
      ['Bản nháp', 'Sự kiện nháp'],
    ]) {
      const button = screen.getByRole('button', { name: new RegExp(`^${tab}`) })
      expect(button).toHaveTextContent('(1)')
      fireEvent.click(button)
      expect(screen.getAllByText(title).length).toBeGreaterThan(0)
      expect(screen.queryByText('Hết hạn nhưng chưa diễn ra')).not.toBeInTheDocument()
    }
  })
  it('sorts by event date and start time in both directions, keeps missing dates last and does not mutate input', () => {
    const events: AdminEvent[] = [
      {
        ...mockEvents[0],
        id: '1',
        name: 'Sớm',
        dateHappen: undefined,
        dateStart: '2026-11-15',
        timeStart: '08:00',
      },
      {
        ...mockEvents[0],
        id: '2',
        name: 'Muộn',
        dateHappen: '2026-11-15T10:00:00+07:00',
        dateStart: '2026-11-15',
        timeStart: '10:00',
      },
      {
        ...mockEvents[0],
        id: '3',
        name: 'Cũ',
        dateHappen: undefined,
        dateStart: '2026-11-14',
        timeStart: '15:00',
      },
      { ...mockEvents[0], id: '4', name: 'Không có ngày', dateHappen: undefined, dateStart: '' },
    ]
    renderWithQueryClient(<FanpageEventListView events={events} />)
    const before = (first: string, second: string) =>
      Boolean(
        screen.getAllByText(first)[0].compareDocumentPosition(screen.getAllByText(second)[0]) &
        Node.DOCUMENT_POSITION_FOLLOWING
      )
    fireEvent.click(screen.getByRole('button', { name: 'Thời gian & Địa điểm: chưa sắp xếp' }))
    expect(before('Muộn', 'Sớm')).toBe(true)
    expect(before('Sớm', 'Cũ')).toBe(true)
    expect(before('Cũ', 'Không có ngày')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Thời gian & Địa điểm: mới nhất trước' }))
    expect(before('Cũ', 'Sớm')).toBe(true)
    expect(before('Sớm', 'Muộn')).toBe(true)
    expect(before('Muộn', 'Không có ngày')).toBe(true)
    expect(
      screen.getByRole('button', { name: 'Thời gian & Địa điểm: cũ nhất trước' })
    ).toBeInTheDocument()
    expect(events.map((event) => event.id)).toEqual(['1', '2', '3', '4'])
  })
  it('includes completed events in the ended tab and excludes them from upcoming', () => {
    renderWithQueryClient(
      <FanpageEventListView events={[{ ...mockEvents[1], status: 'COMPLETED' }]} />
    )
    fireEvent.click(screen.getByRole('button', { name: /Đã kết thúc/i }))
    expect(screen.getAllByText(mockEvents[1].name).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: /Đang diễn ra/i }))
    expect(screen.queryAllByText(mockEvents[1].name)).toHaveLength(0)
  })
  it('renders top layout with breadcrumb, header, and create button', () => {
    renderWithQueryClient(<FanpageEventListView events={mockEvents} />)

    // Breadcrumb
    expect(screen.getByText('Quản trị fanpage')).toBeInTheDocument()

    // Title and button
    expect(screen.getByRole('heading', { level: 1, name: 'Quản lý sự kiện' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tạo sự kiện mới/i })).toBeInTheDocument()

    // Status tabs with counts
    expect(screen.getByRole('button', { name: /Tất cả/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Đang diễn ra/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Đang mở đăng ký/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Đã kết thúc/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Bản nháp/i })).toBeInTheDocument()
  })

  it('renders table columns correctly without duplicate headings or Quyền lợi column', () => {
    renderWithQueryClient(<FanpageEventListView events={mockEvents} />)

    // Inner duplicate title should NOT exist
    expect(screen.queryByRole('heading', { level: 2, name: 'Danh sách sự kiện' })).toBeNull()

    // Column headers
    expect(screen.getByText('Tên sự kiện')).toBeInTheDocument()
    expect(screen.getByText('Thời gian & Địa điểm')).toBeInTheDocument()
    expect(screen.getByText('Đã đăng ký')).toBeInTheDocument()
    expect(screen.getByText('Trạng thái')).toBeInTheDocument()
    expect(screen.getByText('Thao tác')).toBeInTheDocument()

    // "Quyền lợi" column header should be removed
    expect(screen.queryByText('Quyền lợi')).toBeNull()
  })

  it('renders event registration as pure text without progress bar percentage', () => {
    renderWithQueryClient(<FanpageEventListView events={mockEvents} />)

    // Management keeps the total visible alongside the gender breakdown.
    expect(screen.getAllByRole('group', { name: 'Số lượng đăng ký' })[0]).toHaveTextContent(
      '45 / 80'
    )
    // Should NOT display percentage badge like "56%" or "60%"
    expect(screen.queryByText('56%')).toBeNull()
    expect(screen.queryByText('60%')).toBeNull()
  })

  it('hides the Status column header and badges when active tab is "Đã kết thúc"', () => {
    renderWithQueryClient(<FanpageEventListView events={mockEvents} />)

    // Initially on "Tất cả", Status column header is visible
    expect(screen.getByText('Trạng thái')).toBeInTheDocument()

    // Click "Đã kết thúc" tab
    const closedTabBtn = screen.getByRole('button', { name: /Đã kết thúc/i })
    fireEvent.click(closedTabBtn)

    // Status column should be hidden
    expect(screen.queryByText('Trạng thái')).toBeNull()
  })

  it('renders clean empty state when no events match', () => {
    renderWithQueryClient(<FanpageEventListView events={[]} />)

    expect(
      screen.getAllByText('Không tìm thấy sự kiện nào phù hợp với bộ lọc.').length
    ).toBeGreaterThan(0)
  })

  it('hides navigation for a single page and keeps its size selector', () => {
    renderWithQueryClient(<FanpageEventListView events={mockEvents} />)

    expect(screen.getByText(/Hiển thị/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Trước' })).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Số sự kiện mỗi trang' })).toBeInTheDocument()
  })

  it('opens FanpageEventFilterModal without duplicate status section and supports removable active filter chips', async () => {
    vi.spyOn(eventFilterOptionsService, 'getFilterOptions').mockResolvedValue({
      academicYears: [{ id: 1, label: '2026 - 2027', note: '2026-2027' }],
      semesters: [
        {
          id: 1,
          number: 1,
          label: 'HK1 - NH 2026 - 2027',
          shortLabel: 'HK1',
          academicYear: '2026 - 2027',
        },
      ],
      eventTypes: [
        { id: 1, label: 'Workshop' },
        { id: 2, label: 'Volunteer' },
      ],
      fanpages: [],
      criterias: [],
      pointCategories: [
        { id: 1, label: 'Mục I · Học tập', level: 0 },
        { id: 101, label: 'Mục I.a', level: 1, parentCategoryId: 1 },
        { id: 102, label: 'Mục I.b', level: 1, parentCategoryId: 1 },
        { id: 5, label: 'Mục V · Đoàn thể', level: 0 },
        { id: 501, label: 'Mục V.a', level: 1, parentCategoryId: 5 },
      ],
    })

    renderWithQueryClient(<FanpageEventListView events={mockEvents} />)

    fireEvent.click(screen.getByRole('button', { name: /Bộ lọc/ }))

    expect(await screen.findByText('Năm học & Học kỳ')).toBeInTheDocument()
    expect(screen.queryByText('Trạng thái sự kiện')).not.toBeInTheDocument()
    expect(screen.getByText('Tình trạng chỗ đăng ký')).toBeInTheDocument()

    // Expand ĐRL & SV5T section: only root categories appear initially, children appear after clicking a root
    fireEvent.click(await screen.findByRole('button', { name: /Quyền lợi sinh viên/ }))
    expect(screen.getByRole('button', { name: 'Mục I · Học tập' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mục V · Đoàn thể' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mục I.a' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mục V.a' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Mục I · Học tập' }))
    expect(screen.getByText('Chi tiết theo mục con:')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mục I.a' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mục I.b' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mục V.a' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mục I · Học tập' }))

    // Toggle Workshop event type chip and apply
    fireEvent.click(await screen.findByRole('button', { name: 'Workshop' }))
    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }))

    expect(
      screen.getByText('Workshop: Kỹ năng viết CV và phỏng vấn thành công')
    ).toBeInTheDocument()
    expect(screen.queryByText('Sự kiện chiếu phim gây quỹ')).not.toBeInTheDocument()

    const removeWorkshopChip = screen.getByRole('button', { name: 'Xóa bộ lọc Workshop' })
    expect(removeWorkshopChip).toBeInTheDocument()
    fireEvent.click(removeWorkshopChip)

    expect(screen.getByText('Sự kiện chiếu phim gây quỹ')).toBeInTheDocument()
  })
  it('paginates events after filtering and resets the page when searching', () => {
    const events = Array.from({ length: 25 }, (_, i) => ({
      ...mockEvents[0],
      id: String(i + 1),
      name: `Event ${String(i + 1).padStart(2, '0')}`,
    }))
    const onChange = vi.fn()
    renderWithQueryClient(<FanpageEventListView events={events} paginationUrl={{ onChange }} />)
    expect(screen.getByText('Hiển thị 1–10 trong 25 sự kiện')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Event 11' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sau' }))
    expect(screen.getByRole('link', { name: 'Event 11' })).toBeInTheDocument()
    expect(onChange).toHaveBeenLastCalledWith(2, 10)
    fireEvent.change(screen.getByPlaceholderText('Tìm theo tên sự kiện, địa điểm...'), {
      target: { value: 'Event 25' },
    })
    expect(screen.getByRole('link', { name: 'Event 25' })).toBeInTheDocument()
    expect(screen.getByText('Hiển thị 1–1 trong 1 sự kiện')).toBeInTheDocument()
    expect(onChange).toHaveBeenLastCalledWith(1, 10)
  })
  it('uses page scroll without inner overflow, offsets the sticky header under the navbar, and uses compact 88px rows with 8px gap', () => {
    renderWithQueryClient(<FanpageEventListView events={mockEvents} onEventClick={vi.fn()} />)

    const region = screen.getByRole('region', { name: 'Danh sách sự kiện' })
    expect(region.className).not.toMatch(/overflow-auto|max-h-\[/)

    const header = screen.getByText('Tên sự kiện').parentElement as HTMLElement
    expect(header.className).toContain('sticky')
    expect(header.className).toContain('top-16')

    const listWrapper = header.nextElementSibling as HTMLElement
    expect(listWrapper.className).toContain('gap-2')
    expect(listWrapper.className).toContain('pt-2')

    const titleLink = screen.getByRole('link', { name: mockEvents[0].name })
    expect(titleLink.className).toContain('truncate')

    const locationText = screen.getByText(mockEvents[0].location)
    expect(locationText.className).toContain('truncate')

    const firstRow = titleLink.closest('.grid') as HTMLElement
    expect(firstRow.className).toContain('min-h-[88px]')
    expect(firstRow.className).toContain('items-center')
    expect(firstRow.className).toContain('py-4')
    expect(firstRow).toHaveTextContent('Workshop')
    expect(firstRow).not.toHaveTextContent('EVT-0004')
  })
})
