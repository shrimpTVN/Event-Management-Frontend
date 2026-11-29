import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EventFilterButton, EventFilterChips } from '../EventFilterControls'
import { EventFilterModal } from '../EventFilterModal'
import { eventService } from '../../services/eventService'
import { useAuthStore } from '@/features/auth'
import { eventFilterOptionsService } from '../../services/eventFilterOptionsService'
import { fanpageSearchService } from '@/features/fanpage/services/fanpageSearchService'
import * as filterUtils from '../../utils/eventFilters'

Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })

const options = {
  academicYears: [],
  semesters: [],
  eventTypes: [],
  fanpages: [{ id: 3, label: 'Đơn vị A' }],
  criterias: [],
  pointCategories: [
    { id: 10, label: 'Mục I', level: 0, childIds: [10, 11, 12, 111, 121] },
    { id: 11, label: 'Mục I.a', level: 1, parentCategoryId: 10, childIds: [11, 111] },
    { id: 12, label: 'Mục I.b', level: 1, parentCategoryId: 10, childIds: [12, 121] },
  ],
}
function provider(ui: React.ReactElement) {
  useAuthStore.setState({ isAuthenticated: false, user: null })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(['event-filter-options'], options)
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

describe('event filter controls', () => {
  it('keeps the filter unmounted while closed', () => {
    provider(<EventFilterModal isOpen={false} onClose={vi.fn()} onApply={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('reuses supplied options and preserves draft choices across parent refreshes', () => {
    const loadOptions = vi.spyOn(eventFilterOptionsService, 'getFilterOptions')
    const apply = vi.fn()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useAuthStore.setState({ isAuthenticated: false, user: null })
    const show = () => (
      <QueryClientProvider client={client}>
        <EventFilterModal
          isOpen
          onClose={vi.fn()}
          onApply={apply}
          options={options}
          initialValues={{}}
        />
      </QueryClientProvider>
    )
    const view = render(show())
    fireEvent.click(screen.getByRole('button', { name: 'Đang diễn ra' }))
    view.rerender(show())
    expect(screen.getByRole('button', { name: 'Đang diễn ra' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    expect(loadOptions).not.toHaveBeenCalled()
    loadOptions.mockRestore()
  })

  it('keeps the apply label fixed and skips result matching while editing draft filters', () => {
    const prepareMatcher = vi.spyOn(filterUtils, 'createEventFilterMatcher')
    const apply = vi.fn()
    provider(<EventFilterModal isOpen onClose={vi.fn()} onApply={apply} options={options} />)
    const applyButton = screen.getByRole('button', { name: 'Áp dụng' })
    const running = screen.getByRole('button', { name: 'Đang diễn ra' })
    expect(running).toHaveClass('font-medium', 'transition-none')
    expect(running.className).not.toMatch(/(?:hover:|scale-)/)
    fireEvent.click(running)
    fireEvent.click(screen.getByRole('button', { name: /Nâng cao/ }))
    expect(running).toHaveClass('font-medium', 'bg-brand-subtle', 'text-brand-subtle-foreground')
    expect(running.className).not.toMatch(/(?:hover:|scale-)/)
    expect(screen.getByRole('button', { name: 'Áp dụng' })).toBe(applyButton)
    expect(apply).not.toHaveBeenCalled()
    expect(prepareMatcher).not.toHaveBeenCalled()
    fireEvent.click(applyButton)
    expect(apply).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ status: 'ONGOING' }))
    prepareMatcher.mockRestore()
  })
  it('applies only the selected child and its descendant IDs', () => {
    const apply = vi.fn()
    provider(<EventFilterButton values={{}} onChange={apply} options={options} hideFanpageFilter />)
    fireEvent.click(screen.getByRole('button', { name: 'Bộ lọc sự kiện' }))
    expect(screen.queryByText('Đơn vị tổ chức (Fanpage)')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mục I' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mục I.a' }))
    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }))
    expect(apply).toHaveBeenCalledWith(
      expect.objectContaining({ pointCategoryId: '10,11', childCategoryIds: ['11', '111'] })
    )
  })
  it('keeps selections visible when searching or collapsing a long list of event types', () => {
    const apply = vi.fn()
    const eventTypes = Array.from({ length: 7 }, (_, index) => ({
      id: index + 1,
      label: `Loại ${index + 1}`,
    }))
    provider(
      <EventFilterModal
        isOpen
        onClose={vi.fn()}
        onApply={apply}
        options={{ ...options, eventTypes }}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Loại 1' }))
    expect(screen.queryByRole('button', { name: 'Loại 7' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Xem tất cả loại hình' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm loại hình sự kiện' }), {
      target: { value: 'loai 7' },
    })
    expect(screen.queryByRole('button', { name: 'Loại 2' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Loại 1' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Loại 7' }))
    fireEvent.click(screen.getByRole('button', { name: 'Thu gọn' }))
    expect(screen.getByRole('button', { name: 'Loại 7' })).toHaveAttribute('aria-pressed', 'true')
    expect(apply).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Loại 1' }))
    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }))
    expect(apply).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ eventTypeId: '7' }))
  })
  it('default-selects the first SV5T scope and preserves selections across scopes', async () => {
    const apply = vi.fn()
    const scopedOptions = {
      ...options,
      criterias: [
        { id: 40, label: 'Tình nguyện tốt', scope: 'UNIVERSITY', childIds: [40, 401] },
        { id: 6040, label: 'Tình nguyện tốt', scope: 'FACULTY', childIds: [6040, 6401] },
      ],
    }
    provider(<EventFilterModal isOpen onClose={vi.fn()} onApply={apply} options={scopedOptions} />)
    expect(screen.getByRole('button', { name: 'Tình nguyện tốt' })).toBeInTheDocument()
    const scope = screen.getByRole('combobox', { name: 'Cấp xét' })
    fireEvent.keyDown(scope, { key: 'ArrowDown' })
    fireEvent.click(await screen.findByRole('option', { name: 'Cấp Trường CNTT&TT' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tình nguyện tốt' }))
    fireEvent.keyDown(scope, { key: 'ArrowDown' })
    fireEvent.click(await screen.findByRole('option', { name: 'Cấp ĐHCT' }))
    expect(screen.getByText('Đã chọn ở cấp khác Cấp Trường CNTT&TT (1)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tình nguyện tốt' })).toHaveAttribute(
      'aria-pressed',
      'false'
    )
    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }))
    expect(apply).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ criteriaId: '6040', childCriteriaIds: ['6040', '6401'] })
    )
  })
  it('supports searching when the SV5T scope catalogue grows', async () => {
    const criterias = Array.from({ length: 9 }, (_, index) => ({
      id: index + 1,
      label: 'Tình nguyện tốt',
      scope: index === 8 ? 'UNIVERSITY' : `Cấp xét ${index + 1}`,
    }))
    provider(
      <EventFilterModal
        isOpen
        onClose={vi.fn()}
        onApply={vi.fn()}
        options={{ ...options, criterias }}
      />
    )
    fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm cấp xét' }), {
      target: { value: 'dhct' },
    })
    const select = screen.getByRole('combobox', { name: 'Cấp xét' })
    fireEvent.keyDown(select, { key: 'ArrowDown' })
    expect(await screen.findByRole('option', { name: 'Cấp ĐHCT' })).toBeInTheDocument()
    expect(screen.getAllByRole('option')).toHaveLength(1)
  })
  it('does not fetch events to count draft results when opening the filter', () => {
    const fallback = vi.spyOn(eventService, 'getEvents').mockResolvedValue([])
    provider(
      <EventFilterButton values={{}} onChange={vi.fn()} options={options} hideFanpageFilter />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Bộ lọc sự kiện' }))
    expect(screen.getByRole('button', { name: 'Áp dụng' })).toBeInTheDocument()
    expect(fallback).not.toHaveBeenCalled()
    fallback.mockRestore()
  })
  it('blocks applying an inverted date range', () => {
    const apply = vi.fn()
    provider(
      <EventFilterModal
        isOpen
        onClose={vi.fn()}
        initialValues={{ dateHappenFrom: '2026-11-20', dateHappenTo: '2026-11-15' }}
        onApply={apply}
      />
    )
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.'
    )
    expect(screen.getByRole('button', { name: 'Áp dụng' })).toBeDisabled()
    expect(apply).not.toHaveBeenCalled()
  })

  it('clears an earlier end date and opens the end calendar at the next valid month', () => {
    const apply = vi.fn()
    provider(
      <EventFilterModal
        isOpen
        onClose={vi.fn()}
        initialValues={{ dateHappenFrom: '2030-11-25', dateHappenTo: '2030-11-30' }}
        onApply={apply}
      />
    )
    fireEvent.change(screen.getByRole('textbox', { name: 'Ngày bắt đầu' }), {
      target: { value: '01/12/2030' },
    })
    expect(screen.getByRole('textbox', { name: 'Ngày kết thúc' })).toHaveValue('')
    fireEvent.click(screen.getByRole('button', { name: 'Mở lịch ngày kết thúc' }))
    const calendar = screen.getByRole('group', { name: 'Lịch chọn ngày' })
    expect(calendar).toHaveClass('right-0')
    expect(within(calendar).getByText('Tháng 12, 2030')).toBeInTheDocument()
    expect(within(calendar).getAllByRole('button', { name: '30' })[0]).toBeDisabled()
    fireEvent.click(within(calendar).getAllByRole('button', { name: '2' })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }))
    expect(apply).toHaveBeenCalledWith(
      expect.objectContaining({ dateHappenFrom: '2030-12-01', dateHappenTo: '2030-12-02' })
    )
  })

  it('finds fanpages outside the initial catalogue and keeps selections visible in Advanced', async () => {
    const search = vi
      .spyOn(fanpageSearchService, 'search')
      .mockResolvedValue([{ id: '135', name: 'CLB Ngoài Danh Mục' }])
    const apply = vi.fn()
    provider(<EventFilterModal isOpen onClose={vi.fn()} onApply={apply} options={options} />)
    expect(screen.queryByRole('button', { name: 'Chọn fanpage' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Nâng cao/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Chọn fanpage' }))
    await waitFor(() =>
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'end',
      })
    )
    fireEvent.click(screen.getByRole('checkbox', { name: 'Đơn vị A' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm fanpage' }), {
      target: { value: 'Ngoài Danh Mục' },
    })
    fireEvent.click(await screen.findByRole('checkbox', { name: 'CLB Ngoài Danh Mục' }))
    expect(search).toHaveBeenCalledWith('Ngoài Danh Mục', 25, expect.any(AbortSignal))
    const selections = screen.getByRole('region', { name: 'Đã chọn (2)' })
    expect(within(selections).getAllByRole('checkbox', { checked: true })).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Xong' }))
    expect(screen.queryByRole('searchbox', { name: 'Tìm fanpage' })).not.toBeInTheDocument()
    expect(screen.queryByText('Đơn vị A')).not.toBeInTheDocument()
    expect(screen.queryByText('CLB Ngoài Danh Mục')).not.toBeInTheDocument()
    const picker = screen.getByRole('button', { name: 'Đã chọn 2 fanpage' })
    expect(picker).toHaveFocus()
    fireEvent.click(picker)
    const reopened = screen.getByRole('region', { name: 'Đã chọn (2)' })
    const localSelection = within(reopened).getByRole('checkbox', {
      name: 'Đơn vị A',
      checked: true,
    })
    localSelection.focus()
    fireEvent.click(localSelection)
    expect(screen.getByRole('checkbox', { name: 'Đơn vị A', checked: false })).toHaveFocus()
    expect(
      within(screen.getByRole('region', { name: 'Đã chọn (1)' })).getByRole('checkbox', {
        name: 'CLB Ngoài Danh Mục',
        checked: true,
      })
    ).toBeInTheDocument()
    expect(apply).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }))
    expect(apply).toHaveBeenCalledWith(expect.objectContaining({ fanpageIds: ['135'] }))
    search.mockRestore()
  })

  it('shows Chọn fanpage directly without a double accordion when hideTermFilter is set', () => {
    const apply = vi.fn()
    provider(
      <EventFilterModal
        isOpen
        onClose={vi.fn()}
        onApply={apply}
        options={options}
        hideTermFilter
        showStudentQuickFilters
        canFilterMySchool
        mySchoolLabel="Trường CNTT&TT"
      />
    )
    expect(screen.queryByRole('button', { name: /Đơn vị tổ chức/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chọn fanpage' })).toBeInTheDocument()
    expect(screen.queryByText('Năm học')).not.toBeInTheDocument()
    expect(screen.queryByText('Học kỳ')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Còn chỗ' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Chưa đăng ký' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Đúng Trường của tôi' }))
    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }))
    expect(apply).toHaveBeenCalledWith(
      expect.objectContaining({
        onlyMySchool: true,
      })
    )
  })

  it('prefetches filter options on hover when options are not supplied', () => {
    const loadOptions = vi
      .spyOn(eventFilterOptionsService, 'getFilterOptions')
      .mockResolvedValue(options)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useAuthStore.setState({ isAuthenticated: false, user: null })
    render(
      <QueryClientProvider client={client}>
        <EventFilterButton values={{}} onChange={vi.fn()} />
      </QueryClientProvider>
    )
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Bộ lọc sự kiện' }))
    expect(loadOptions).toHaveBeenCalledTimes(1)
    loadOptions.mockRestore()
  })

  it('renders individual removable chips and suppresses redundant parent DRL labels', () => {
    const onChange = vi.fn()
    const multiOptions = {
      ...options,
      eventTypes: [
        { id: 2, label: 'Workshop' },
        { id: 3, label: 'Hội thảo' },
      ],
    }
    provider(
      <EventFilterChips
        values={{ eventTypeId: '2,3', pointCategoryId: '10,11' }}
        onChange={onChange}
        options={multiOptions}
      />
    )
    expect(screen.queryByRole('button', { name: 'Bỏ lọc: Mục I' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bỏ lọc: Mục I.a' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Bỏ lọc: Workshop' }))
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ eventTypeId: '3', pointCategoryId: '10,11' })
    )
  })
})
