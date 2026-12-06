import { sv5tService } from '../../services/sv5tService'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Sv5tRow } from '../Sv5tRow'
import { Sv5tDetailModal } from '../Sv5tDetailModal'
import type { CriteriaProgressNode } from '../../types/sv5t.types'

vi.mock('../../services/sv5tService', () => ({
  sv5tService: { getCriteriaTransactions: vi.fn().mockResolvedValue([]) },
}))
vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))
vi.mock('../Sv5tSelfEvaluationModal', () => ({
  Sv5tSelfEvaluationModal: ({
    isCompleted,
    currentNote,
  }: {
    isCompleted: boolean
    currentNote: string
  }) => (
    <div role="dialog">
      {isCompleted ? 'Tự chấm đạt' : 'Tự chấm chưa đạt'}
      {currentNote}
    </div>
  ),
}))

afterEach(cleanup)
const recordedNode: CriteriaProgressNode = {
  criteriaId: 403,
  isLeaf: true,
  isSystemCompleted: true,
  completionPercentage: 100,
  name: 'Hiến máu',
  scope: 'UNIVERSITY',
  level: 2,
  childrenOrder: 3,
  isCompleted: true,
  completedChildren: 0,
  totalChildren: 0,
  children: [],
  requiredOccurrences: 2,
  recordedOccurrences: 2,
  isSystemRecorded: true,
  completionSource: 'EVENT_CHECKOUT',
  isSelfEvaluated: false,
}

describe('system progress and manual evaluation UI', () => {
  it('shows system occurrence count while keeping the manual column unevaluated', () => {
    render(<Sv5tRow node={recordedNode} criteriaCode="4.3" isLeaf onSaveProgress={vi.fn()} />)
    expect(screen.getByText('2 lần')).toBeInTheDocument()
    expect(screen.getByTestId('sv5t-combined-result')).toHaveTextContent('2/2 · Đạt')
    fireEvent.click(screen.getByRole('button', { name: 'Đánh giá' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Tự chấm chưa đạt')
  })

  it('shows system, manual, and combined occurrence counts independently when both sources exist', () => {
    render(
      <Sv5tRow
        node={{
          ...recordedNode,
          requiredOccurrences: 3,
          recordedOccurrences: 3,
          systemOccurrences: 1,
          manualOccurrences: 2,
          isSystemCompleted: false,
          isSelfEvaluated: true,
          selfEvaluationNote: 'Ghi chú riêng',
        }}
        criteriaCode="4.3"
        isLeaf
        onSaveProgress={vi.fn()}
      />
    )
    expect(screen.getByText('1 lần')).toBeInTheDocument()
    expect(screen.getByTestId('sv5t-combined-result')).toHaveTextContent('3/3 · Đạt')
    fireEvent.click(screen.getByRole('button', { name: '2 lần' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('Tự đánh giá tiêu chí 4.3')
    expect(within(dialog).queryByText('Hoạt động ghi nhận')).not.toBeInTheDocument()
  })

  it('keeps Dữ liệu ghi nhận unrecorded when a single-occurrence criterion is only self-evaluated', () => {
    const manualOnlyNode: CriteriaProgressNode = {
      ...recordedNode,
      requiredOccurrences: 1,
      recordedOccurrences: 1,
      isCompleted: true,
      isSystemRecorded: false,
      isSystemCompleted: false,
      completionSource: 'MANUAL',
      isSelfEvaluated: true,
      selfEvaluationNote: 'Đạt 3.4/4.0',
    }
    render(<Sv5tRow node={manualOnlyNode} criteriaCode="2.1" isLeaf onSaveProgress={vi.fn()} />)
    expect(screen.getAllByText('Đạt')).toHaveLength(2)
    expect(screen.getByTestId('sv5t-combined-result')).toHaveTextContent('Đạt')
    expect(screen.getByText('—')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Đạt' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Tự chấm đạtĐạt 3.4/4.0')
  })

  it('shows combined result from system completion or incomplete status independently of self-evaluation', () => {
    render(<Sv5tRow node={recordedNode} criteriaCode="4.3" isLeaf onSaveProgress={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Đánh giá' })).toBeInTheDocument()
    expect(screen.getByTestId('sv5t-combined-result')).toHaveTextContent('2/2 · Đạt')

    cleanup()
    render(
      <Sv5tRow
        node={{
          ...recordedNode,
          isCompleted: false,
          isSystemCompleted: false,
          isSystemRecorded: false,
          systemOccurrences: 0,
          manualOccurrences: 0,
          recordedOccurrences: 0,
        }}
        criteriaCode="4.3"
        isLeaf
        onSaveProgress={vi.fn()}
      />
    )
    expect(screen.getByTestId('sv5t-combined-result')).toHaveTextContent('Chưa đạt')

    cleanup()
    render(
      <Sv5tRow
        node={{
          ...recordedNode,
          requiredOccurrences: 3,
          recordedOccurrences: 2,
          systemOccurrences: 1,
          manualOccurrences: 1,
          isCompleted: false,
          isSystemCompleted: false,
          isSelfEvaluated: true,
        }}
        criteriaCode="4.3"
        isLeaf
        onSaveProgress={vi.fn()}
      />
    )
    expect(screen.getAllByText('1 lần')).toHaveLength(2)
    expect(screen.getByRole('button', { name: '1 lần' })).toBeInTheDocument()
    expect(screen.getByTestId('sv5t-combined-result')).toHaveTextContent('2/3 lần')
  })

  it('opens a fresh self-evaluation from system-completed details without preselecting achieved', () => {
    const open = vi.fn()
    render(
      <Sv5tDetailModal
        isOpen
        onClose={vi.fn()}
        node={recordedNode}
        criteriaCode="4.3"
        onOpenSelfEvaluation={open}
      />
    )
    expect(screen.getByText('Chưa đánh giá')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tự đánh giá' }))
    expect(open).toHaveBeenCalledWith('', false)
  })

  it('keeps manual details visible alongside recorded events', () => {
    render(
      <Sv5tDetailModal
        isOpen
        onClose={vi.fn()}
        node={{ ...recordedNode, isSelfEvaluated: true, manualTransactionId: 47, selfEvaluationNote: 'Minh chứng riêng' }}
        criteriaCode="4.3"
        onOpenSelfEvaluation={vi.fn()}
      />
    )
    expect(screen.getByText('Minh chứng riêng')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chỉnh sửa tự chấm' })).toBeInTheDocument()
  })
})

it('lists both recorded donation activities rather than just the latest one', async () => {
  vi.mocked(sv5tService.getCriteriaTransactions).mockResolvedValueOnce([
    {
      id: 1,
      eventId: 51,
      eventName: 'Hiến máu - lần 1/2',
      completionSource: 'EVENT_CHECKOUT',
      createdAt: '2026-11-15T14:02:00Z',
    },
    {
      id: 2,
      eventId: 52,
      eventName: 'Hiến máu - lần 2/2',
      completionSource: 'EVENT_CHECKOUT',
      createdAt: '2026-11-15T14:17:00Z',
    },
    {
      id: 3,
      eventId: 52,
      eventName: 'Hiến máu - lần 2/2',
      completionSource: 'EVENT_CHECKOUT',
      createdAt: '2026-11-15T14:18:00Z',
    },
  ])
  render(
    <Sv5tDetailModal
      isOpen
      onClose={vi.fn()}
      node={recordedNode}
      academicYearId={7}
      criteriaCode="4.3"
    />
  )
  expect(await screen.findByText('Hiến máu - lần 1/2')).toBeInTheDocument()
  expect(screen.getAllByText('Hiến máu - lần 2/2')).toHaveLength(1)
  expect(screen.getByText('2/2 lần')).toBeInTheDocument()
  expect(sv5tService.getCriteriaTransactions).toHaveBeenCalledWith(403, 7)
})
it('reports failed details without claiming that the student has no activities', async () => {
  vi.mocked(sv5tService.getCriteriaTransactions).mockRejectedValueOnce(new Error('Unavailable'))
  render(
    <Sv5tDetailModal
      isOpen
      onClose={vi.fn()}
      node={recordedNode}
      academicYearId={7}
      criteriaCode="4.3"
    />
  )
  expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được hoạt động ghi nhận.')
  expect(screen.queryByText('Chưa có hoạt động nào được ghi nhận.')).not.toBeInTheDocument()
})

it('labels the action as details and shows the requirement before activities', () => {
  render(<Sv5tRow node={recordedNode} criteriaCode="4.3" isLeaf onSaveProgress={vi.fn()} />)
  expect(screen.queryByRole('button', { name: 'Xem' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Chi tiết' }))
  const dialog = screen.getByRole('dialog', { name: 'Chi tiết tiêu chí 4.3' })
  expect(dialog).toBeInTheDocument()
  expect(dialog).toHaveAccessibleDescription('Hiến máu')
  expect(screen.queryByText('Điều kiện cần đạt')).not.toBeInTheDocument()
  expect(screen.getByRole('progressbar', { name: 'Tiến độ ghi nhận' })).toHaveAttribute(
    'aria-valuenow',
    '2'
  )
})
it('shows event dates and recording dates separately and links to the real event', async () => {
  vi.mocked(sv5tService.getCriteriaTransactions).mockResolvedValueOnce([
    {
      id: 9,
      eventId: 23,
      eventName: 'Hiến máu lần 1',
      eventDate: '2026-11-15T01:00:00Z',
      createdAt: '2026-11-17T01:00:00Z',
      completionSource: 'EVENT_CHECKOUT',
    },
  ])
  render(
    <Sv5tDetailModal
      isOpen
      onClose={vi.fn()}
      node={recordedNode}
      criteriaCode="4.3"
      academicYearId={2}
    />
  )
  expect(await screen.findByText('Hiến máu lần 1')).toBeInTheDocument()
  expect(screen.getByText('15/11/2026')).toBeInTheDocument()
  expect(screen.getByText('17/11/2026')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Xem sự kiện' })).toHaveAttribute('href', '/events/23')
})
it('clearly identifies an unlinked record without inventing a name, date or link', async () => {
  vi.mocked(sv5tService.getCriteriaTransactions).mockResolvedValueOnce([
    {
      id: 65,
      eventId: null,
      eventName: null,
      eventDate: null,
      createdAt: '2026-11-11T06:30:00Z',
      completionSource: 'EVENT_CHECKOUT',
    },
  ])
  render(
    <Sv5tDetailModal
      isOpen
      onClose={vi.fn()}
      node={recordedNode}
      criteriaCode="1.3.3"
      academicYearId={2}
    />
  )
  expect(await screen.findByText('Chưa xác định được hoạt động nguồn')).toBeInTheDocument()
  expect(screen.queryByText('Ngày diễn ra')).not.toBeInTheDocument()
  expect(screen.queryByText('Chưa có thông tin')).not.toBeInTheDocument()
  expect(screen.getByText('11/11/2026')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Xem sự kiện' })).not.toBeInTheDocument()
  expect(screen.queryByText('Hoạt động đã ghi nhận')).not.toBeInTheDocument()
})
it('closes on Escape', () => {
  const close = vi.fn()
  render(<Sv5tDetailModal isOpen onClose={close} node={recordedNode} criteriaCode="4.3" />)
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(close).toHaveBeenCalledOnce()
})
