import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { FanpageEventDetailAdminView } from '../FanpageEventDetailAdminView'
import { FanpageEventListView } from '../FanpageEventListView'
import { FanpageMembersView } from '../FanpageMembersView'
import { FanpageDashboardView } from '../FanpageDashboardView'
import { FanpageAbsencePanel } from '../FanpageAbsencePanel'
import { fanpageAdminService } from '../../services/fanpageAdminService'
import { fanpageStatisticsService } from '../../services/fanpageStatisticsService'
import { trainingPointsService } from '@/features/training-points'
import type {
  AdminEvent,
  EventRegistrationItem,
  FanpageSummary,
} from '../../types/fanpageAdmin.types'

vi.mock('@/features/auth', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ user: { id: '2', name: 'Quản trị viên' } }),
  isStaffUser: () => false,
  isStudentUser: () => false,
  isSuperAdminUser: () => false,
  getAccountHomePath: () => '/',
}))

vi.mock('@/features/auth/store/authStore', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ user: { id: '2', name: 'Quản trị viên' } }),
}))

vi.mock('@/features/training-points', () => ({
  trainingPointsService: {
    getAcademicYears: vi.fn(),
    getSemesters: vi.fn(),
  },
}))

vi.mock('@/components/ui/EChartsReact', () => ({
  EChartsReact: ({ option }: { option: unknown }) => (
    <div data-testid="chart" data-option={JSON.stringify(option)} />
  ),
}))

vi.mock('../../services/fanpageAdminService', () => ({
  fanpageAdminService: {
    getEventAttendees: vi.fn(),
    getPointCategories: vi.fn().mockResolvedValue([]),
    getSv5tCriterias: vi.fn().mockResolvedValue([]),
    batchCheckInAttendees: vi.fn(),
    batchCheckOutAttendees: vi.fn(),
    confirmAttendance: vi.fn(),
    checkInAttendee: vi.fn(),
    checkOutAttendee: vi.fn(),
    finalizeAttendance: vi.fn(),
    changeEventStatus: vi.fn(),
    completeEventAttendance: vi.fn(),
    exportAttendeesCsv: vi.fn(),
    getFanpageMembers: vi.fn(),
    getFanpageInvitations: vi.fn(),
  },
}))

vi.mock('../../services/fanpageStatisticsService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/fanpageStatisticsService')>()),
  fanpageStatisticsService: {
    getEventOverview: vi.fn().mockResolvedValue({
      capacity: 20,
      totalRegistrations: 1,
      totalAttended: 0,
      attendanceRate: 0,
    }),
    getEventStatusFunnel: vi.fn().mockResolvedValue({
      registeredCount: 1,
      selfCheckedInCount: 0,
      checkedInCount: 0,
      spendingConfirmCount: 0,
      confirmedCount: 0,
      completedCount: 0,
      absentCount: 0,
      cancelledCount: 0,
    }),
    getDashboard: vi.fn(),
    getDemographics: vi.fn().mockResolvedValue({ cohorts: [], schools: [], majors: [] }),
    getAbsentRates: vi.fn().mockResolvedValue([]),
    getAbsentStudents: vi.fn(),
    alertAbsentStudents: vi.fn(),
  },
}))

const originalMatchMedia = window.matchMedia

function mockMobileViewport(isMobile = true) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: isMobile ? query.includes('767px') : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </MemoryRouter>
  )
}

const sampleEvent: AdminEvent = {
  id: '10',
  code: 'EVT-0010',
  name: 'Ngày hội tình nguyện',
  description: 'Hoạt động cộng đồng',
  eventTypeId: 1,
  eventTypeName: 'Tình nguyện',
  fanpageId: '7',
  organizerName: 'Đoàn trường',
  dateStart: '2026-11-13',
  dateEnd: '2026-11-13',
  timeStart: '07:00',
  timeEnd: '11:00',
  format: 'OFFLINE',
  location: 'Hội trường Rùa',
  capacity: 100,
  registeredCount: 2,
  checkedInCount: 1,
  status: 'PUBLISHED',
  bannerUrl: '',
  requiresApproval: false,
  attendanceMethod: 'MANUAL',
  attendanceSessionType: 'BOTH',
  autoEmail: false,
  isPublic: true,
  trainingPoints: 3,
  trainingPointCategoryCode: 'V.b',
  sv5tCriteriaName: 'Tình nguyện tốt',
  hasCertificate: false,
  tags: [],
  createdAt: '',
}

const sampleAttendees: EventRegistrationItem[] = [
  {
    id: '1',
    userId: '11',
    studentId: 'B2100001',
    fullName: 'Nguyễn Văn A',
    major: 'Kỹ thuật phần mềm',
    kNumber: 49,
    email: 'a@student.ctu.edu.vn',
    phone: '',
    registeredAt: '2026-11-10',
    status: 'REGISTERED',
  },
]

beforeEach(() => {
  mockMobileViewport(true)
  vi.clearAllMocks()
  HTMLElement.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  cleanup()
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: originalMatchMedia,
  })
})

describe('Fanpage admin mobile responsive layouts (< 768px)', () => {
  it('renders mobile attendee cards and sticky save bar in FanpageEventDetailAdminView', async () => {
    vi.mocked(fanpageAdminService.getEventAttendees).mockResolvedValue(sampleAttendees)

    const { container } = renderWithClient(
      <FanpageEventDetailAdminView event={sampleEvent} onBack={vi.fn()} onEditClick={vi.fn()} />
    )

    expect(await screen.findByText('Nguyễn Văn A')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Thống kê tham gia' })).toHaveClass('grid-cols-2')
    expect(
      within(await screen.findByRole('article', { name: 'Đăng ký hợp lệ' })).getByText('1')
    ).toBeInTheDocument()
    expect(container.querySelector('.min-w-\\[850px\\]')).toBeNull()
    expect(screen.getByText('Thông tin & tùy chọn sự kiện')).toBeInTheDocument()

    const checkbox = screen.getByRole('checkbox', { name: 'Check-in Nguyễn Văn A' })
    expect(checkbox).toBeInTheDocument()
    expect(checkbox).not.toBeChecked()
    fireEvent.click(checkbox)
    expect(screen.getByRole('button', { name: /^Lưu check-in \(\d+\)$/ })).toBeInTheDocument()
    fireEvent.click(checkbox)
    expect(screen.queryByRole('button', { name: /^Lưu check-in \(\d+\)$/ })).not.toBeInTheDocument()
    fireEvent.click(checkbox)
    expect(screen.getByRole('button', { name: /^Lưu check-in \(\d+\)$/ })).toBeInTheDocument()
  })

  it('uses MobileFilterSheet and trims event codes in FanpageEventListView on mobile', () => {
    const { container } = renderWithClient(
      <FanpageEventListView
        events={[sampleEvent]}
        onEventClick={vi.fn()}
        onCreateEventClick={vi.fn()}
        onEditClick={vi.fn()}
      />
    )

    expect(container.querySelector('.min-w-\\[760px\\]')).toBeNull()
    expect(screen.queryByText('EVT-0010')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Trạng thái sự kiện' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Bộ lọc/i })).toBeInTheDocument()
  })

  it('opens mobile event actions without opening the event and invokes edit', () => {
    const onEventClick = vi.fn()
    const onEditClick = vi.fn()
    const upcoming = { ...sampleEvent, startsAt: '2099-01-02T08:00:00Z', endsAt: null }
    renderWithClient(
      <FanpageEventListView
        events={[
          upcoming,
          { ...sampleEvent, id: 'done', name: 'Sự kiện đã chốt', status: 'COMPLETED' },
        ]}
        onEventClick={onEventClick}
        onEditClick={onEditClick}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Tùy chọn sự kiện Ngày hội tình nguyện' }))
    expect(screen.getByRole('dialog', { name: 'Ngày hội tình nguyện' })).toBeInTheDocument()
    expect(onEventClick).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Chỉnh sửa sự kiện' }))
    expect(onEditClick).toHaveBeenCalledWith(upcoming)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Tùy chọn sự kiện Sự kiện đã chốt' })
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Xem sự kiện Sự kiện đã chốt' }))
    expect(onEventClick).toHaveBeenCalledWith('done')
  })

  it('renders compact member cards without desktop min-w grid in FanpageMembersView on mobile', async () => {
    vi.mocked(fanpageAdminService.getFanpageMembers).mockResolvedValue([
      {
        id: '1',
        userId: '3',
        fullName: 'Trần Minh Tâm',
        email: 'tam@ctu.edu.vn',
        phone: '0909123456',
        staffId: 'CB-0999',
        title: 'Cộng tác viên ban tổ chức',
        joinedAt: '12/11/2026',
        role: 'COLLABORATOR',
        avatarText: 'TT',
        isActive: true,
      },
    ])
    vi.mocked(fanpageAdminService.getFanpageInvitations).mockResolvedValue([])

    const { container } = renderWithClient(
      <FanpageMembersView
        currentFanpage={{ id: '7', name: 'Fanpage A', role: 'ADMIN' } as FanpageSummary}
      />
    )

    expect(await screen.findByText('Trần Minh Tâm')).toBeInTheDocument()
    expect(container.querySelector('.min-w-\\[760px\\]')).toBeNull()
    expect(screen.queryByText('CB-0999')).not.toBeInTheDocument()
    expect(screen.queryByText('0909123456')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mời thành viên' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Ngày tham gia/i })).not.toBeInTheDocument()
    const overflowBtn = screen.getAllByRole('button', { name: 'Tùy chọn khác' })[0]
    expect(overflowBtn.className.split(/\s+/)).toContain('bg-transparent')
    expect(overflowBtn.className.split(/\s+/)).not.toContain('bg-white')
    fireEvent.click(screen.getByRole('button', { name: 'Xem thông tin Trần Minh Tâm' }))
    expect(screen.getByRole('dialog', { name: 'Thông tin liên hệ thành viên' })).toBeInTheDocument()
    expect(screen.getByText('0909123456')).toBeVisible()
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('hides single redundant tab bar on mobile for non-admin member view', async () => {
    vi.mocked(fanpageAdminService.getFanpageMembers).mockResolvedValue([
      {
        id: '1',
        userId: '3',
        fullName: 'Trần Minh Tâm',
        email: 'tam@ctu.edu.vn',
        title: 'Cộng tác viên ban tổ chức',
        joinedAt: '',
        role: 'COLLABORATOR',
        avatarText: 'TT',
        isActive: true,
      },
    ])

    renderWithClient(
      <FanpageMembersView
        currentFanpage={{ id: '7', name: 'Fanpage A', role: 'Cộng tác viên' } as FanpageSummary}
      />
    )

    expect(await screen.findByText('Trần Minh Tâm')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Thành viên \(/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mời thành viên' })).not.toBeInTheDocument()
  })

  it('shows mobile error alert with retry when getFanpageMembers fails in FanpageMembersView', async () => {
    vi.mocked(fanpageAdminService.getFanpageMembers)
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce([
        {
          id: '1',
          userId: '3',
          fullName: 'Trần Minh Tâm',
          email: 'tam@ctu.edu.vn',
          title: 'Cộng tác viên ban tổ chức',
          joinedAt: '',
          role: 'COLLABORATOR',
          avatarText: 'TT',
          isActive: true,
        },
      ])
    vi.mocked(fanpageAdminService.getFanpageInvitations).mockResolvedValue([])

    renderWithClient(
      <FanpageMembersView
        currentFanpage={{ id: '7', name: 'Fanpage A', role: 'ADMIN' } as FanpageSummary}
      />
    )

    expect(await screen.findByText('Không tải được danh sách thành viên.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByText('Trần Minh Tâm')).toBeInTheDocument()
  })

  it('renders MobileFilterSheet controls and mobile topEvents cards in FanpageDashboardView', async () => {
    vi.mocked(trainingPointsService.getAcademicYears).mockResolvedValue([
      {
        id: 2,
        code: '2026 - 2027',
        startDate: '2026-08-01',
        endDate: '2027-07-31',
        isActive: true,
      },
    ])
    vi.mocked(trainingPointsService.getSemesters).mockResolvedValue([
      {
        id: 9,
        number: 1,
        academicYearId: 2,
        academicYear: '2026-2027',
        startDate: '2026-08-01',
        endDate: '2026-12-31',
      },
    ])
    vi.mocked(fanpageStatisticsService.getDashboard).mockResolvedValue({
      overview: { totalEvents: 3, totalRegistrations: 50, totalAttendees: 40, totalFollowers: 100 },
      monthlyTrends: [],
      eventDistribution: [],
      topEvents: [
        {
          eventId: 10,
          eventName: 'Hội thảo AI 2026',
          eventDate: '2026-11-13',
          totalRegistrations: 50,
          totalAttendees: 40,
          attendanceRate: 80,
        },
      ],
      demographics: { cohorts: [], schools: [], majors: [] },
    })

    const { container } = renderWithClient(
      <FanpageDashboardView
        currentFanpage={{ id: '7', name: 'Fanpage kiểm thử' } as FanpageSummary}
        onEventClick={vi.fn()}
      />
    )

    expect(await screen.findByText('Hội thảo AI 2026')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Năm học phân tích' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Học kỳ phân tích' })).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Học kỳ phân tích' })).not.toBeInTheDocument()
    await waitFor(() => {
      expect(container.querySelector('table')).toBeNull()
    })
  })

  it('renders mobile student cards instead of a table in FanpageAbsencePanel', async () => {
    vi.mocked(fanpageStatisticsService.getAbsentStudents).mockResolvedValue([
      {
        userId: 81,
        studentId: 'B2300001',
        fullName: 'Sinh viên A',
        email: 'a@student.ctu.edu.vn',
        absenceCount: 3,
      },
    ])

    const { container } = renderWithClient(
      <FanpageAbsencePanel
        fanpageId="7"
        fanpageName="Fanpage kiểm thử"
        year={2026}
        semesterId="9"
      />
    )

    expect(await screen.findByText('Sinh viên A')).toBeInTheDocument()
    expect(container.querySelector('table')).toBeNull()
    expect(screen.getByRole('checkbox', { name: 'Chọn Sinh viên A' })).toBeInTheDocument()
  })
})
