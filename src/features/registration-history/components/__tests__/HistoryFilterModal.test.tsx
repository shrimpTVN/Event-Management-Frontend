import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/features/auth'
import type { EventFilterOptions } from '@/features/events/services/eventFilterOptionsService'
import { HistoryFilterModal } from '../HistoryFilterModal'

Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })

const options: EventFilterOptions = {
  academicYears: [{ id: 1, label: '2026 - 2027' }],
  semesters: [{ id: 1, number: 1, label: 'HK1', academicYear: '2026 - 2027' }],
  eventTypes: [
    { id: 2, label: 'Workshop' },
    { id: 3, label: 'Hội thảo' },
  ],
  fanpages: [{ id: 7, label: 'CLB Tin học' }],
  criterias: [
    { id: 40, label: 'Tình nguyện tốt', scope: 'UNIVERSITY', childIds: [40, 401] },
    { id: 6040, label: 'Tình nguyện tốt', scope: 'FACULTY', childIds: [6040, 6401] },
  ],
  pointCategories: [
    { id: 10, label: 'Mục I · Học tập', level: 0, childIds: [10, 11, 111] },
    { id: 11, label: 'Mục I.a', level: 1, parentCategoryId: 10, childIds: [11, 111] },
  ],
}

function renderModal(props: Partial<React.ComponentProps<typeof HistoryFilterModal>> = {}) {
  useAuthStore.setState({ isAuthenticated: false, user: null })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <HistoryFilterModal
        isOpen
        onClose={vi.fn()}
        onApply={vi.fn()}
        options={options}
        organizerOptions={[
          { id: '7', label: 'CLB Tin học' },
          { id: '9', label: 'Đoàn Trường CNTT' },
        ]}
        {...props}
      />
    </QueryClientProvider>
  )
}

describe('HistoryFilterModal', () => {
  it('stays unmounted when closed and excludes status section while keeping Nâng cao collapsed by default', () => {
    renderModal({ isOpen: false })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    renderModal({ isOpen: true })
    expect(screen.getByRole('heading', { name: 'Bộ lọc lịch sử tham gia' })).toBeInTheDocument()
    expect(screen.queryByText('Trạng thái sự kiện')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Nâng cao \(Năm học, Học kỳ, Đơn vị tổ chức\)/ })).toHaveAttribute(
      'aria-expanded',
      'false'
    )
  })

  it('supports attendance filters, hierarchical ĐRL, default-scoped SV5T, and Nâng cao term + fanpage picker', () => {
    const onApply = vi.fn()
    renderModal({ onApply })

    // Default SV5T scope shows standard immediately
    expect(screen.getByRole('button', { name: 'Tình nguyện tốt' })).toBeInTheDocument()

    // Select attendance state, event type, ĐRL parent -> child, SV5T, and organizer via EventFanpageFilter
    fireEvent.click(screen.getByRole('button', { name: 'Chưa điểm danh' }))
    fireEvent.click(screen.getByRole('button', { name: 'Workshop' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mục I · Học tập' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mục I.a' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tình nguyện tốt' }))
    fireEvent.click(screen.getByRole('button', { name: /Nâng cao/ }))
    expect(screen.getByText('Năm học')).toBeInTheDocument()
    expect(screen.getByText('Học kỳ')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Chọn fanpage' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'CLB Tin học' }))
    fireEvent.click(screen.getByRole('button', { name: 'Xong' }))

    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }))
    expect(onApply).toHaveBeenCalledExactlyOnceWith({
      attendanceStates: ['UNCHECKED'],
      eventTypeIds: ['2'],
      pointCategoryIds: ['10', '11'],
      criteriaIds: ['40'],
      fanpageIds: ['7'],
    })
  })

  it('blocks applying an inverted date range', () => {
    const onApply = vi.fn()
    renderModal({
      onApply,
      initialValues: { dateHappenFrom: '2026-11-25', dateHappenTo: '2026-11-20' },
    })
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.'
    )
    expect(screen.getByRole('button', { name: 'Áp dụng' })).toBeDisabled()
    expect(onApply).not.toHaveBeenCalled()
  })
})
