import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { StudentRightSidebar } from '../StudentRightSidebar'

const api = vi.hoisted(() => ({
  getSemesters: vi.fn(),
  getAcademicYears: vi.fn(),
  getSemesterPointGroupedTree: vi.fn(),
  getSemesterPointSummary: vi.fn(),
}))
const sv5tApi = vi.hoisted(() => ({
  getStudentCriteriaProgress: vi.fn(),
}))
const authState = vi.hoisted(() => ({
  isAuthenticated: true,
  user: { id: 7 } as { id: number } | null,
}))

vi.mock('@/features/training-points', () => ({ trainingPointsService: api }))
vi.mock('@/features/sv5t', () => ({ sv5tService: sv5tApi }))
vi.mock('@/features/auth', () => ({
  useAuthStore: () => authState,
}))
vi.mock('@/features/registration-history', () => ({
  historyService: { getMyHistory: async () => [] },
}))
vi.mock('../EventCalendarWidget', () => ({ EventCalendarWidget: () => null }))
vi.mock('../DrlScoreGauge', () => ({
  DrlScoreGauge: ({ score, classification }: any) => (
    <div>
      {score}:{classification}
    </div>
  ),
}))

function mount() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <StudentRightSidebar />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  authState.isAuthenticated = true
  authState.user = { id: 7 }
  api.getSemesters.mockResolvedValue([{ id: 9, number: 1, academicYearId: 2, status: 'ONGOING' }])
  api.getAcademicYears.mockResolvedValue([{ id: 2, code: '2026-2027', isActive: true }])
  api.getSemesterPointGroupedTree.mockResolvedValue([
    {
      id: 1,
      name: 'I. Trách nhiệm, tinh thần và thái độ',
      maximum: 10,
      totalPoint: 15,
      isAtMaximum: true,
      completionPercentage: 100,
    },
    {
      id: 2,
      name: 'II. Trách nhiệm chấp hành pháp luật',
      maximum: 25,
      totalPoint: 15,
      isAtMaximum: false,
      completionPercentage: 60,
    },
  ])
  api.getSemesterPointSummary.mockResolvedValue({
    totalPoint: 81,
    maximum: 100,
    classificationLabel: 'Tốt',
    pointsNeeded: 9,
  })
  sv5tApi.getStudentCriteriaProgress.mockResolvedValue({
    academicYearId: 2,
    academicYear: '2026-2027',
    scope: 'UNIVERSITY',
    completionPercentage: 60,
    isEligible: false,
    completedLeafCriteria: 4,
    totalLeafCriteria: 8,
    completedMainCriteria: 3,
    totalMainCriteria: 5,
    criteria: [
      {
        criteriaId: 10,
        name: 'Đạo đức tốt',
        scope: 'UNIVERSITY',
        level: 1,
        childrenOrder: 1,
        isCompleted: true,
        completedChildren: 2,
        totalChildren: 2,
        requiredChildren: 2,
        completionPercentage: 100,
        children: [],
      },
      {
        criteriaId: 30,
        name: 'Thể lực tốt',
        scope: 'UNIVERSITY',
        level: 1,
        childrenOrder: 3,
        isCompleted: false,
        completedChildren: 0,
        totalChildren: 1,
        requiredChildren: 1,
        completionPercentage: 0,
        children: [],
      },
    ],
  })
})

afterEach(cleanup)

it('uses the backend summary and metadata rather than summing tree or reclassifying', async () => {
  mount()
  expect(await screen.findByText('81:Tốt')).toBeInTheDocument()
  expect(screen.getByText('10/10')).toBeInTheDocument()
  expect(screen.getByText('9 điểm')).toBeInTheDocument()
})

it('shows an error instead of claiming the maximum rank when summary fails and allows retry', async () => {
  api.getSemesterPointSummary.mockRejectedValueOnce(new Error('offline'))
  mount()
  expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được điểm rèn luyện.')
  expect(screen.queryByText('Đã đạt mức xếp loại tối đa!')).not.toBeInTheDocument()

  api.getSemesterPointSummary.mockResolvedValue({
    totalPoint: 81,
    maximum: 100,
    classificationLabel: 'Tốt',
    pointsNeeded: 9,
  })
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByText('81:Tốt')).toBeInTheDocument()
})

it('does not request a fallback semester when no semester is configured', async () => {
  api.getSemesters.mockResolvedValue([])
  mount()
  expect(await screen.findByText('Chưa có dữ liệu điểm rèn luyện.')).toBeInTheDocument()
  expect(api.getSemesterPointGroupedTree).not.toHaveBeenCalled()
  expect(api.getSemesterPointSummary).not.toHaveBeenCalled()
})

it('renders a login invitation card when unauthenticated', () => {
  authState.isAuthenticated = false
  authState.user = null
  mount()

  expect(screen.getByText('Theo dõi ĐRL & SV5T')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Đăng nhập ngay/i })).toHaveAttribute('href', '/login')
  expect(api.getSemesters).not.toHaveBeenCalled()
})

it('links incomplete DRL criteria to filtered event search while keeping completed items static', async () => {
  mount()
  expect(await screen.findByText('81:Tốt')).toBeInTheDocument()

  expect(screen.getByText('Mục I')).toBeInTheDocument()
  expect(screen.getByText('Mục II')).toBeInTheDocument()
  expect(screen.queryByText('I. Trách nhiệm, tinh thần và thái độ')).toBeNull()

  const incompleteLink = screen.getByRole('link', { name: /Mục II/i })
  expect(incompleteLink).toHaveAttribute('href', '/events?pointCategoryId=2&status=OPEN_REGISTRATION')
  expect(incompleteLink).not.toHaveAttribute('title')

  expect(screen.queryByRole('link', { name: /^Mục I\s/i })).toBeNull()
})

it('switches lazily to the SV5T tab and links incomplete standards to filtered events', async () => {
  mount()
  expect(await screen.findByText('81:Tốt')).toBeInTheDocument()
  expect(sv5tApi.getStudentCriteriaProgress).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('tab', { name: 'Sinh viên 5 tốt' }))

  expect(await screen.findByText('3/5 tiêu chuẩn')).toBeInTheDocument()
  expect(sv5tApi.getStudentCriteriaProgress).toHaveBeenCalledWith(2, 'UNIVERSITY')

  const incompleteSv5tLink = screen.getByRole('link', { name: /Thể lực tốt/i })
  expect(incompleteSv5tLink).toHaveAttribute('href', '/events?criteriaId=30&status=OPEN_REGISTRATION')
  expect(incompleteSv5tLink).not.toHaveAttribute('title')
  expect(screen.queryByRole('link', { name: /Đạo đức tốt/i })).toBeNull()
  expect(screen.getByRole('link', { name: /Xem chi tiết SV 5 Tốt/i })).toHaveAttribute(
    'href',
    '/sv5t'
  )
})
