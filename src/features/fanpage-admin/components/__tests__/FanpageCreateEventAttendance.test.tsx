import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { mediaService } from '@/shared'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { FanpageCreateEventView } from '../FanpageCreateEventView'
import { fanpageAdminService } from '../../services/fanpageAdminService'
import { trainingPointsService } from '@/features/training-points/services/trainingPointsService'
import type { AdminEvent, FanpageSummary } from '../../types/fanpageAdmin.types'

vi.mock('@/features/training-points/services/trainingPointsService', () => ({
  trainingPointsService: {
    getAcademicYears: vi.fn().mockResolvedValue([
      { id: 7, code: '2029 - 2030' },
      { id: 8, code: '2030 - 2031' },
    ]),
    getSemesters: vi.fn().mockResolvedValue([
      { id: 1, number: 1, academicYearId: 7 },
      { id: 2, number: 1, academicYearId: 8 },
    ]),
  },
}))

vi.mock('@/shared/services/educationCatalogService', () => ({
  educationCatalogService: {
    getSchools: vi.fn().mockResolvedValue([{ id: 8, name: 'CNTT', isActive: true }]),
  },
}))

vi.mock('@/shared', () => ({
  mediaService: { uploadImage: vi.fn().mockResolvedValue('https://example.com/poster.jpg') },
}))
vi.mock('@/components/ui/date-picker', () => ({
  DatePicker: (props: import('@/components/ui/date-picker').DatePickerProps) => (
    <input
      id={props.id}
      value={props.value || ''}
      placeholder={props.placeholder}
      aria-invalid={props['aria-invalid']}
      aria-describedby={props['aria-describedby']}
      data-min-date={props.minDate}
      data-max-date={props.maxDate}
      onChange={(event) => props.onChange?.(event.target.value)}
    />
  ),
}))
vi.mock('@/components/ui/time-select', () => ({
  TimeSelect: (props: import('@/components/ui/time-select').TimeSelectProps) => (
    <input
      id={props.id}
      value={props.value || ''}
      placeholder={props.placeholder}
      aria-invalid={props['aria-invalid']}
      aria-describedby={props['aria-describedby']}
      data-min-time={props.minTime}
      data-max-time={props.maxTime}
      onChange={(event) => props.onChange?.(event.target.value)}
    />
  ),
}))
vi.mock('../../services/fanpageAdminService', () => ({
  MOCK_EVENT_TYPES: [{ id: 1, name: 'Tình nguyện' }],
  MOCK_SEMESTERS: [{ id: 1, name: 'Học kỳ 1' }],
  fanpageAdminService: {
    getEventTypes: vi.fn().mockResolvedValue([{ id: 1, name: 'Tình nguyện' }]),
    getPointCategories: vi.fn().mockResolvedValue([]),
    getSv5tCriterias: vi.fn().mockResolvedValue([]),
    createAdminEvent: vi.fn().mockResolvedValue({ id: 10 }),
    updateAdminEvent: vi.fn().mockResolvedValue({ id: 10 }),
    changeEventStatus: vi.fn(),
  },
}))

const fanpage: FanpageSummary = {
  id: '7',
  name: 'Đoàn trường',
  fullName: 'Đoàn trường',
  role: 'ADMIN',
  isVerified: true,
  email: '',
  phone: '',
  address: '',
  followersCount: 0,
  eventsCount: 0,
  description: '',
}
const existing: AdminEvent = {
  id: '10',
  code: 'EVT10',
  name: 'Sự kiện nộp ảnh',
  description: 'Nội dung',
  eventTypeId: 1,
  semesterId: 1,
  eventTypeName: 'Tình nguyện',
  fanpageId: '7',
  organizerName: fanpage.name,
  dateStart: '2030-01-03',
  dateEnd: '2030-01-03',
  timeStart: '08:00',
  timeEnd: '11:00',
  dateOpen: '2030-01-01T08:00:00+07:00',
  dateClose: '2030-01-02T08:00:00+07:00',
  format: 'OFFLINE',
  location: 'Hội trường',
  capacity: 100,
  registeredCount: 0,
  checkedInCount: 0,
  status: 'DRAFT',
  bannerUrl: 'https://example.com/poster.jpg',
  requiresApproval: false,
  allowSelfCheck: true,
  attendanceMethod: 'STUDENT_PROOF',
  attendanceSessionType: 'END',
  autoEmail: false,
  isPublic: true,
  hasCertificate: false,
  tags: [],
  createdAt: '',
}
const originalViewportQuery = window.matchMedia
function setViewport(width: number) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: query.includes('767px') && width < 768,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  })
}
beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:poster'),
  })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
  vi.spyOn(window, 'alert').mockImplementation(() => {})
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: originalViewportQuery,
  })
})

function open(initialEvent?: AdminEvent) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const onSaveEvent = vi.fn()
  const onBack = vi.fn()
  const view = render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <FanpageCreateEventView
          currentFanpage={fanpage}
          onBack={onBack}
          onSaveEvent={onSaveEvent}
          initialEvent={initialEvent}
        />
      </QueryClientProvider>
    </MemoryRouter>
  )
  return { ...view, onSaveEvent, onBack }
}

describe('event form draft validation and preview', { timeout: 20000 }, () => {
  it('does not save incomplete drafts locally and rejects incomplete server draft without uploading', async () => {
    const first = open()
    fireEvent.change(screen.getByLabelText(/Tên sự kiện/), { target: { value: 'Đang soạn' } })
    fireEvent.change(first.container.querySelector('input[type=file]')!, {
      target: { files: [new File(['poster'], 'poster.jpg', { type: 'image/jpeg' })] },
    })
    expect(Object.keys(localStorage).filter((key) => key.startsWith('event-form:'))).toEqual([])
    expect(screen.queryByText(/Đã lưu tạm trên thiết bị/)).not.toBeInTheDocument()
    first.unmount()
    open()
    expect(screen.queryByRole('dialog', { name: 'Tiếp tục nội dung chưa lưu?' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Khôi phục' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Lưu bản nháp' }))
    expect(
      screen.getByText('Bản nháp trên hệ thống cần đầy đủ thông tin. Vui lòng bổ sung các trường còn thiếu.')
    ).toBeInTheDocument()
    expect(fanpageAdminService.createAdminEvent).not.toHaveBeenCalled()
    expect(mediaService.uploadImage).not.toHaveBeenCalled()
  })

  it('guards back and reload after an edit, and lets the user keep editing', async () => {
    const view = open()
    fireEvent.click(screen.getByRole('button', { name: 'Hủy bỏ' }))
    expect(view.onBack).toHaveBeenCalledTimes(1)
    fireEvent.change(screen.getByLabelText(/Tên sự kiện/), { target: { value: 'Đang soạn' } })
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Hủy bỏ' }))
    const dialog = await screen.findByRole('dialog', { name: 'Rời trang tạo sự kiện?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tiếp tục nhập' }))
    expect(view.onBack).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText(/Tên sự kiện/)).toHaveValue('Đang soạn')
    fireEvent.click(screen.getByRole('button', { name: 'Hủy bỏ' }))
    fireEvent.click(screen.getByRole('button', { name: /^Rời trang$/ }))
    expect(view.onBack).toHaveBeenCalledTimes(2)
  })

  it('does not discard selected points until a period change is confirmed', async () => {
    open({
      ...existing,
      eventPoints: [{ pointCategoryId: 3, pointCategoryName: 'Tình nguyện', point: 5 }],
    })
    await waitFor(() => expect(screen.getByLabelText(/Năm học/)).toHaveTextContent('2029 - 2030'))
    fireEvent.keyDown(screen.getByLabelText(/Năm học/), { key: 'ArrowDown' })
    fireEvent.click(await screen.findByRole('option', { name: '2030 - 2031' }))
    fireEvent.click(screen.getByRole('button', { name: 'Giữ nguyên' }))
    expect(screen.getByLabelText(/Năm học/)).toHaveTextContent('2029 - 2030')
    expect(screen.getByRole('button', { name: 'Bỏ chọn Tình nguyện' })).toBeInTheDocument()
    fireEvent.keyDown(screen.getByLabelText(/Năm học/), { key: 'ArrowDown' })
    fireEvent.click(await screen.findByRole('option', { name: '2030 - 2031' }))
    fireEvent.click(screen.getByRole('button', { name: 'Đổi và bỏ các mục ĐRL' }))
    expect(screen.getByLabelText(/Năm học/)).toHaveTextContent('2030 - 2031')
    expect(screen.queryByRole('button', { name: 'Bỏ chọn Tình nguyện' })).not.toBeInTheDocument()
  })

  it('previews entered text without submitting or uploading', async () => {
    open(existing)
    const livePreview = within(screen.getByRole('complementary'))
    fireEvent.change(screen.getByLabelText(/Tên sự kiện/), {
      target: { value: 'Tên mới trong bản xem trước' },
    })
    expect(livePreview.getByText('Tên mới trong bản xem trước')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Xem trước' }))
    const dialog = screen.getByRole('dialog', { name: 'Xem trước sự kiện' })
    expect(
      within(dialog).getByRole('heading', { name: 'Tên mới trong bản xem trước' })
    ).toBeInTheDocument()
    expect(within(dialog).getByText(existing.description)).toBeInTheDocument()
    expect(fanpageAdminService.updateAdminEvent).not.toHaveBeenCalled()
    expect(mediaService.uploadImage).not.toHaveBeenCalled()
  })

  it('defaults the live preview poster to the fanpage avatar when no banner is uploaded', () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <FanpageCreateEventView
            currentFanpage={{ ...fanpage, avatarUrl: 'https://example.com/fanpage-avatar.png' }}
            onBack={vi.fn()}
            onSaveEvent={vi.fn()}
          />
        </QueryClientProvider>
      </MemoryRouter>
    )

    const livePreview = within(screen.getByRole('complementary'))
    const defaultPoster = livePreview.getByAltText('Chưa nhập tên sự kiện')
    expect(defaultPoster).toHaveAttribute('src', 'https://example.com/fanpage-avatar.png')
    expect(defaultPoster).toHaveClass('opacity-35')
    expect(
      livePreview.getByRole('button', { name: 'Tải ảnh bìa từ thiết bị' })
    ).toBeInTheDocument()
    expect(screen.queryByAltText('Banner Preview')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Đơn vị tổ chức')).not.toBeInTheDocument()
    expect(screen.getAllByRole('switch')).toHaveLength(2)
  })

  it('keeps the previous image when a selected file is invalid', () => {
    const view = open(existing)
    fireEvent.change(view.container.querySelector('input[type=file]')!, {
      target: { files: [new File(['pdf'], 'poster.pdf', { type: 'application/pdf' })] },
    })
    expect(screen.getByText('Chọn ảnh PNG, JPG hoặc WEBP.')).toBeInTheDocument()
    expect(screen.getByAltText('Banner Preview')).toHaveAttribute('src', existing.bannerUrl)
    const largeFile = new File(['poster'], 'poster.jpg', { type: 'image/jpeg' })
    Object.defineProperty(largeFile, 'size', { value: 11 * 1024 * 1024 })
    fireEvent.change(view.container.querySelector('input[type=file]')!, {
      target: { files: [largeFile] },
    })
    expect(screen.getByText(/tối đa 10 MB\.$/)).toBeInTheDocument()
    expect(mediaService.uploadImage).not.toHaveBeenCalled()
  })

  it('calculates automatic opening after a slow image upload when publishing', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2029-12-20T08:00:00Z'))
    const view = open(existing)
    await waitFor(() =>
      expect(screen.getByLabelText(/Học kỳ áp dụng/)).toHaveTextContent('Học kỳ 1')
    )
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Thời điểm mở đăng ký' })).getByRole('radio', {
        name: 'Tự động (5 phút sau khi đăng bài)',
      })
    )
    fireEvent.change(view.container.querySelector('input[type=file]')!, {
      target: { files: [new File(['poster'], 'poster.jpg', { type: 'image/jpeg' })] },
    })
    vi.mocked(mediaService.uploadImage).mockImplementationOnce(async () => {
      vi.setSystemTime(new Date('2029-12-20T08:20:37Z'))
      return 'https://example.com/new-poster.jpg'
    })
    fireEvent.click(screen.getByRole('button', { name: 'Cập nhật sự kiện' }))
    await waitFor(() => expect(view.onSaveEvent).toHaveBeenCalled())
    expect(fanpageAdminService.updateAdminEvent).toHaveBeenCalledWith(
      '10',
      expect.objectContaining({ dateOpen: '2029-12-20T08:25:37.000Z' })
    )
    expect(Object.keys(localStorage).filter((key) => key.startsWith('event-form:'))).toEqual([])
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })
})

describe('attendance settings in the event form', { timeout: 20000 }, () => {
  it('reveals a collapsed mobile benefits section when the server rejects its points', async () => {
    const originalMatchMedia = window.matchMedia
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches: query.includes('767px'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    })
    try {
      vi.mocked(fanpageAdminService.updateAdminEvent).mockRejectedValueOnce({
        response: { data: { errors: { eventPoints: 'Điểm rèn luyện vượt quá mức cho phép.' } } },
      })
      const view = open(existing)
      await waitFor(() =>
        expect(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ })).toHaveTextContent(
          'Học kỳ 1'
        )
      )
      const section = Array.from(view.container.querySelectorAll('details')).find((item) =>
        item.querySelector('summary')?.textContent?.includes('Quyền lợi')
      )!
      expect(section.open).toBe(false)
      fireEvent.click(screen.getAllByRole('button', { name: 'Lưu bản nháp' })[0])
      expect(await screen.findByText('Điểm rèn luyện vượt quá mức cho phép.')).toBeVisible()
      expect(section.open).toBe(true)
      expect(screen.getByRole('button', { name: 'Chọn mục điểm rèn luyện' })).toHaveFocus()
      expect(view.onSaveEvent).not.toHaveBeenCalled()
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      })
    }
  })

  it('sends only the agreed create DTO fields and self check permission', async () => {
    const view = open()
    expect(screen.getByRole('button', { name: 'Chọn mục điểm rèn luyện' })).toBeDisabled()
    expect(screen.getByText('Chọn năm học và học kỳ để tải danh mục ĐRL.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Chọn năm học' }))
    expect(screen.getByLabelText(/Năm học/)).toHaveFocus()
    fireEvent.keyDown(await screen.findByLabelText(/Năm học/), { key: 'ArrowDown' })
    fireEvent.click(await screen.findByRole('option', { name: '2029 - 2030' }))
    expect(screen.getByText('Chọn học kỳ để tải danh mục ĐRL.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Chọn học kỳ' }))
    expect(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ })).toHaveFocus()
    fireEvent.keyDown(await screen.findByRole('combobox', { name: /Học kỳ áp dụng/ }), {
      key: 'ArrowDown',
    })
    fireEvent.click(await screen.findByRole('option', { name: /Học kỳ 1/ }))
    expect(screen.getByRole('button', { name: 'Chọn mục điểm rèn luyện' })).toBeEnabled()
    expect(screen.queryByText(/để tải danh mục ĐRL/)).not.toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText(/Nhập nội dung/), {
      target: { value: 'Nội dung thử nghiệm' },
    })
    fireEvent.change(screen.getByLabelText(/Tên sự kiện/), { target: { value: 'Thử nộp ảnh' } })
    fireEvent.change(screen.getByLabelText(/Địa điểm tổ chức/), { target: { value: 'Hội trường' } })
    fireEvent.change(screen.getByLabelText(/Tổng số người tham gia/), {
      target: { value: '100' },
    })
    fireEvent.change(screen.getByPlaceholderText('Chọn ngày diễn ra...'), {
      target: { value: '2030-01-03' },
    })
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Thời điểm mở đăng ký' })).getByRole('radio', {
        name: 'Hẹn ngày giờ cụ thể',
      })
    )
    fireEvent.change(screen.getByPlaceholderText('Ngày mở cổng...'), {
      target: { value: '2030-01-01' },
    })
    fireEvent.change(screen.getByPlaceholderText('Ngày đóng cổng...'), {
      target: { value: '2030-01-02' },
    })
    fireEvent.change(view.container.querySelector('input[type=file]')!, {
      target: { files: [new File(['poster'], 'poster.jpg', { type: 'image/jpeg' })] },
    })
    expect(screen.getByRole('switch', { name: 'Cho phép sinh viên tự điểm danh' })).toHaveAttribute(
      'aria-checked',
      'true'
    )
    fireEvent.click(screen.getAllByRole('button', { name: 'Xuất bản sự kiện' })[0])
    await waitFor(() =>
      expect(fanpageAdminService.createAdminEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          allowSelfCheck: true,
          fanpageId: 7,
          genderConstraint: false,
          schoolId: null,
          criteriaId: null,
        })
      )
    )
    expect(
      Object.keys(vi.mocked(fanpageAdminService.createAdminEvent).mock.calls[0][0]).sort()
    ).toEqual(
      [
        'name',
        'description',
        'location',
        'dateHappen',
        'dateOpen',
        'dateClose',
        'capacity',
        'maleQuantity',
        'femaleQuantity',
        'genderConstraint',
        'schoolId',
        'bannerUrl',
        'allowSelfCheck',
        'eventTypeId',
        'fanpageId',
        'semesterId',
        'criteriaId',
        'eventPoints',
      ].sort()
    )
    expect(fanpageAdminService.changeEventStatus).toHaveBeenCalledWith('10', 'PUBLISHED')
    expect(view.onSaveEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '10',
        attendanceMethod: 'STUDENT_PROOF',
      }),
      true
    )
  })

  it('preserves backend restrictions and sends one criterion without unsupported fields', async () => {
    const view = open({
      ...existing,
      sv5tCriteriaId: 20,
      sv5tCriteriaIds: [20, 6],
      schoolId: 8,
      genderConstraint: true,
      maleQuantity: 40,
      femaleQuantity: 60,
      format: 'ONLINE',
      tags: ['tình nguyện'],
      hasCertificate: true,
    })
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ })).toHaveTextContent('Học kỳ 1')
    )
    fireEvent.click(screen.getAllByRole('button', { name: 'Lưu bản nháp' })[0])
    await waitFor(() =>
      expect(fanpageAdminService.updateAdminEvent).toHaveBeenCalledWith(
        '10',
        expect.objectContaining({
          allowSelfCheck: true,
          criteriaId: 20,
          schoolId: 8,
          genderConstraint: true,
          maleQuantity: 40,
          femaleQuantity: 60,
          dateHappen: new Date('2030-01-03T08:00:00').toISOString(),
          dateOpen: new Date(existing.dateOpen!).toISOString(),
        })
      )
    )
    const payload = vi.mocked(fanpageAdminService.updateAdminEvent).mock.calls[0][1]
    for (const key of [
      'fanpageId',
      'dateEnd',
      'attendanceMethod',
      'attendanceSessionType',
      'format',
      'requiresApproval',
      'hasCertificate',
      'tags',
      'criteriaIds',
    ])
      expect(payload).not.toHaveProperty(key)
    expect(view.onSaveEvent).toHaveBeenCalledWith(
      expect.objectContaining({ allowSelfCheck: true, genderConstraint: true, schoolId: 8 }),
      false
    )
  })
  it('does not display options unsupported by the backend', () => {
    open(existing)
    for (const label of [
      /Hình thức tổ chức/,
      /Phiên điểm danh bắt buộc/,
      /Giấy chứng nhận tham gia/,
      /Từ khóa tìm kiếm/,
    ])
      expect(screen.queryByLabelText(label)).not.toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Giờ kết thúc')).not.toBeInTheDocument()
  })
  it('rejects registration closing after event start instead of changing the event time', async () => {
    open({ ...existing, dateClose: '2030-01-04T08:00:00+07:00' })
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ })).toHaveTextContent('Học kỳ 1')
    )
    fireEvent.click(screen.getAllByRole('button', { name: 'Lưu bản nháp' })[0])
    expect(
      screen.getByText('Thời gian đóng đăng ký không được sau giờ bắt đầu sự kiện.')
    ).toBeInTheDocument()
    expect(window.alert).not.toHaveBeenCalled()
    expect(fanpageAdminService.updateAdminEvent).not.toHaveBeenCalled()
  })
  it('defaults opening five minutes ahead to avoid a past timestamp', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-15T17:42:00+07:00'))
    open()
    const openModeGroup = screen.getByRole('radiogroup', { name: 'Thời điểm mở đăng ký' })
    expect(
      within(openModeGroup).getByRole('radio', { name: 'Tự động (5 phút sau khi đăng bài)' })
    ).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByPlaceholderText('Ngày mở cổng...')).not.toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Giờ mở')).not.toBeInTheDocument()
  })
  it('shows every required-field error inline without alert or upload', () => {
    open()
    fireEvent.click(screen.getAllByRole('button', { name: 'Xuất bản sự kiện' })[0])
    expect(screen.getByText('Vui lòng nhập tên sự kiện.')).toBeInTheDocument()
    expect(screen.getByText('Vui lòng nhập nội dung sự kiện.')).toBeInTheDocument()
    expect(screen.getByText('Vui lòng tải lên ảnh bìa sự kiện.')).toBeInTheDocument()
    expect(screen.getByLabelText(/Tên sự kiện/)).toHaveAttribute('aria-invalid', 'true')
    expect(window.alert).not.toHaveBeenCalled()
    expect(fanpageAdminService.createAdminEvent).not.toHaveBeenCalled()
  })
  it('revalidates closing immediately when opening changes, including equality', () => {
    open(existing)
    const openDate = screen.getByPlaceholderText('Ngày mở cổng...')
    fireEvent.change(openDate, { target: { value: '2030-01-02' } })
    fireEvent.change(screen.getByPlaceholderText('Giờ mở'), { target: { value: '08:00' } })
    expect(screen.queryByText(/Thời gian đóng đăng ký không được trước/)).not.toBeInTheDocument()
    expect(screen.getByPlaceholderText('Giờ đóng')).toHaveAttribute('data-min-time', '08:00')
    fireEvent.change(screen.getByPlaceholderText('Giờ đóng'), { target: { value: '08:01' } })
    expect(
      screen.queryByText('Thời gian đóng đăng ký không được trước thời gian mở đăng ký.')
    ).not.toBeInTheDocument()
  })
  it('shows server validation at the corresponding field and keeps the form open', async () => {
    vi.mocked(fanpageAdminService.updateAdminEvent).mockRejectedValueOnce({
      response: {
        data: { data: { name: 'Tên sự kiện đã tồn tại.' }, message: 'Validation error' },
      },
    })
    const view = open(existing)
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ })).toHaveTextContent('Học kỳ 1')
    )
    fireEvent.click(screen.getAllByRole('button', { name: 'Cập nhật sự kiện' })[0])
    expect(await screen.findByText('Tên sự kiện đã tồn tại.')).toBeInTheDocument()
    expect(screen.getByLabelText(/Tên sự kiện/)).toHaveAttribute(
      'aria-describedby',
      'event-error-name'
    )
    expect(view.onSaveEvent).not.toHaveBeenCalled()
    expect(window.alert).not.toHaveBeenCalled()
  })
  it('keeps publication errors inline and allows retrying the saved draft', async () => {
    vi.mocked(fanpageAdminService.changeEventStatus).mockRejectedValueOnce(
      new Error('Máy chủ tạm thời không khả dụng.')
    )
    const view = open(existing)
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ })).toHaveTextContent('Học kỳ 1')
    )
    fireEvent.click(screen.getAllByRole('button', { name: 'Cập nhật sự kiện' })[0])
    expect(await screen.findByText(/Đã lưu sự kiện nhưng chưa xuất bản được/)).toBeInTheDocument()
    expect(view.onSaveEvent).not.toHaveBeenCalled()
    expect(window.alert).not.toHaveBeenCalled()
    fireEvent.click(screen.getAllByRole('button', { name: 'Cập nhật sự kiện' })[0])
    await waitFor(() =>
      expect(view.onSaveEvent).toHaveBeenCalledWith(
        expect.objectContaining({ id: '10', status: 'PUBLISHED' }),
        true
      )
    )
    expect(fanpageAdminService.createAdminEvent).not.toHaveBeenCalled()
  })
  it('reuses the newly saved event ID when publishing fails and is retried', async () => {
    vi.mocked(fanpageAdminService.changeEventStatus).mockRejectedValueOnce(
      new Error('Thử lại sau.')
    )
    const view = open()
    fireEvent.keyDown(await screen.findByLabelText(/Năm học/), { key: 'ArrowDown' })
    fireEvent.click(await screen.findByRole('option', { name: '2029 - 2030' }))
    fireEvent.keyDown(await screen.findByRole('combobox', { name: /Học kỳ áp dụng/ }), {
      key: 'ArrowDown',
    })
    fireEvent.click(await screen.findByRole('option', { name: /Học kỳ 1/ }))
    fireEvent.change(screen.getByLabelText(/Tên sự kiện/), { target: { value: 'Sự kiện thử' } })
    fireEvent.change(screen.getByLabelText(/Địa điểm tổ chức/), { target: { value: 'Hội trường' } })
    fireEvent.change(screen.getByPlaceholderText(/Nhập nội dung/), {
      target: { value: 'Nội dung' },
    })
    fireEvent.change(screen.getByLabelText(/Tổng số người tham gia/), {
      target: { value: '100' },
    })
    fireEvent.change(screen.getByPlaceholderText('Chọn ngày diễn ra...'), {
      target: { value: '2030-01-03' },
    })
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Thời điểm mở đăng ký' })).getByRole('radio', {
        name: 'Hẹn ngày giờ cụ thể',
      })
    )
    fireEvent.change(screen.getByPlaceholderText('Ngày mở cổng...'), {
      target: { value: '2030-01-01' },
    })
    fireEvent.change(screen.getByPlaceholderText('Ngày đóng cổng...'), {
      target: { value: '2030-01-02' },
    })
    fireEvent.change(view.container.querySelector('input[type=file]')!, {
      target: { files: [new File(['poster'], 'poster.jpg', { type: 'image/jpeg' })] },
    })
    fireEvent.click(screen.getAllByRole('button', { name: 'Xuất bản sự kiện' })[0])
    expect(await screen.findByText(/Đã lưu sự kiện nhưng chưa xuất bản được/)).toBeInTheDocument()
    expect(view.onSaveEvent).not.toHaveBeenCalled()
    fireEvent.click(screen.getAllByRole('button', { name: 'Xuất bản sự kiện' })[0])
    await waitFor(() =>
      expect(view.onSaveEvent).toHaveBeenCalledWith(
        expect.objectContaining({ id: '10', status: 'PUBLISHED' }),
        true
      )
    )
    expect(fanpageAdminService.createAdminEvent).toHaveBeenCalledTimes(1)
    expect(fanpageAdminService.updateAdminEvent).toHaveBeenCalledWith('10', expect.any(Object))
  })
  it('requires selecting a year before a semester and clears the previous semester on year change', async () => {
    const view = open(existing)
    await waitFor(() => expect(screen.getByLabelText(/Năm học/)).toHaveTextContent('2029 - 2030'))
    expect(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ })).toHaveTextContent('Học kỳ 1')
    fireEvent.keyDown(screen.getByLabelText(/Năm học/), { key: 'ArrowDown' })
    fireEvent.click(await screen.findByRole('option', { name: '2030 - 2031' }))
    expect(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ })).toHaveTextContent(
      'Chọn học kỳ áp dụng'
    )
    expect(fanpageAdminService.getPointCategories).toHaveBeenCalledWith(1)
    fireEvent.click(screen.getAllByRole('button', { name: 'Lưu bản nháp' })[0])
    expect(screen.getByText('Vui lòng chọn học kỳ hợp lệ.')).toBeInTheDocument()
    expect(fanpageAdminService.updateAdminEvent).not.toHaveBeenCalled()
    fireEvent.keyDown(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ }), {
      key: 'ArrowDown',
    })
    expect(await screen.findAllByRole('option')).toHaveLength(1)
    fireEvent.click(screen.getByRole('option', { name: 'Học kỳ 1' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Lưu bản nháp' })[0])
    await waitFor(() =>
      expect(fanpageAdminService.updateAdminEvent).toHaveBeenCalledWith(
        '10',
        expect.objectContaining({ semesterId: 2, eventPoints: [] })
      )
    )
    expect(view.onSaveEvent).toHaveBeenCalledWith(
      expect.objectContaining({ semesterName: 'Học kỳ 1 · 2030 - 2031' }),
      false
    )
  })
  it('shows a compact point selector and keeps removal connected to the saved benefits', async () => {
    open({
      ...existing,
      eventPoints: [
        {
          pointCategoryId: 2,
          pointCategoryName: 'Tham gia hội thảo',
          pointCategoryCode: 'I.a',
          point: 2,
          maximum: 3,
        },
      ],
    })
    await waitFor(() => expect(screen.getByLabelText(/Năm học/)).toHaveTextContent('2029 - 2030'))
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ chọn Tham gia hội thảo' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Lưu bản nháp' })[0])
    await waitFor(() =>
      expect(fanpageAdminService.updateAdminEvent).toHaveBeenCalledWith(
        '10',
        expect.objectContaining({ eventPoints: [] })
      )
    )
    fireEvent.click(screen.getByRole('button', { name: 'Chọn mục điểm rèn luyện' }))
    expect(await screen.findByRole('dialog', { name: 'Điểm rèn luyện' })).toBeInTheDocument()
  })
})

describe('mobile event form layout', () => {
  it('groups registration fields, preserves hidden quotas, and saves switch changes with the same API contract', async () => {
    setViewport(390)
    const view = open({
      ...existing,
      genderConstraint: true,
      maleQuantity: 40,
      femaleQuantity: 60,
      schoolId: 8,
    })
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ })).toHaveTextContent('Học kỳ 1')
    )
    const registration = screen.getByRole('region', { name: 'Đăng ký tham gia' })
    expect(registration).toContainElement(screen.getByLabelText('Đối tượng đăng ký'))
    expect(registration).toContainElement(screen.getByLabelText(/Tổng số người tham gia/))
    const gender = screen.getByRole('switch', { name: 'Giới hạn số lượng nam/nữ' })
    expect(gender).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(gender)
    expect(screen.queryByLabelText('Nam')).not.toBeInTheDocument()
    fireEvent.click(gender)
    expect(screen.getByLabelText('Nam')).toHaveValue(40)
    expect(screen.getByLabelText('Nữ')).toHaveValue(60)
    expect(screen.getByText('Tự điểm danh: Bật')).toBeInTheDocument()
    const attendanceDetails = Array.from(view.container.querySelectorAll('details')).find((item) =>
      item.querySelector('summary')?.textContent?.includes('Tự điểm danh')
    )!
    attendanceDetails.open = true
    fireEvent.click(screen.getByRole('switch', { name: 'Cho phép sinh viên tự điểm danh' }))
    expect(screen.getByText('Tự điểm danh: Tắt')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Lưu bản nháp' })[0])
    await waitFor(() =>
      expect(fanpageAdminService.updateAdminEvent).toHaveBeenCalledWith(
        '10',
        expect.objectContaining({
          genderConstraint: true,
          maleQuantity: 40,
          femaleQuantity: 60,
          schoolId: 8,
          allowSelfCheck: false,
        })
      )
    )
    expect(view.onSaveEvent).toHaveBeenCalled()
  })

  it('summarizes benefits while collapsed and allows saving when the gender limit is off', async () => {
    setViewport(320)
    const view = open({
      ...existing,
      genderConstraint: false,
      capacity: 10,
      maleQuantity: 40,
      femaleQuantity: 0,
      sv5tCriteriaId: 20,
      eventPoints: [{ pointCategoryId: 2, pointCategoryName: 'Hội thảo', point: 2 }],
    })
    await waitFor(() => expect(screen.getByText('1 mục ĐRL · 1 tiêu chí SV5T')).toBeInTheDocument())
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ })).toHaveTextContent('Học kỳ 1')
    )
    const benefits = Array.from(view.container.querySelectorAll('details')).find((item) =>
      item.querySelector('summary')?.textContent?.includes('Quyền lợi')
    )!
    expect(benefits.open).toBe(false)
    fireEvent.click(screen.getAllByRole('button', { name: 'Lưu bản nháp' })[0])
    expect(screen.queryByLabelText('Nam')).not.toBeInTheDocument()
    await waitFor(() =>
      expect(fanpageAdminService.updateAdminEvent).toHaveBeenCalledWith(
        '10',
        expect.objectContaining({
          capacity: 10,
          genderConstraint: false,
          maleQuantity: 0,
          femaleQuantity: 0,
        })
      )
    )
  })

  it('blocks saving and focuses invalid quotas when the gender limit is on', async () => {
    setViewport(320)
    open({
      ...existing,
      genderConstraint: true,
      capacity: 10,
      maleQuantity: 40,
      femaleQuantity: 0,
    })
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ })).toHaveTextContent('Học kỳ 1')
    )
    fireEvent.click(screen.getAllByRole('button', { name: 'Lưu bản nháp' })[0])
    expect(screen.getByLabelText('Nam')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Nam')).toHaveFocus()
    expect(fanpageAdminService.updateAdminEvent).not.toHaveBeenCalled()
  })

  it.each([768, 1024, 1280])(
    'uses grouped registration and switches on desktop at %spx',
    async (width) => {
      setViewport(width)
      const view = open(existing)
      await waitFor(() =>
        expect(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ })).toHaveTextContent(
          'Học kỳ 1'
        )
      )
      expect(screen.getByRole('switch', { name: 'Giới hạn số lượng nam/nữ' })).toBeInTheDocument()
      expect(
        screen.getByRole('switch', { name: 'Cho phép sinh viên tự điểm danh' })
      ).toBeInTheDocument()
      expect(screen.getByRole('region', { name: 'Đăng ký tham gia' })).toContainElement(
        screen.getByLabelText('Đối tượng đăng ký')
      )
      expect(view.container.querySelector('details')).toBeNull()
      expect(screen.getByRole('heading', { name: 'Lịch & đăng ký' })).toBeInTheDocument()
    }
  )
})

it.each([true, false])(
  'retains backend self attendance permission %s when saving unrelated edits',
  async (allowSelfCheck) => {
    open({
      ...existing,
      allowSelfCheck,
      attendanceMethod: allowSelfCheck ? 'MANUAL' : 'STUDENT_PROOF',
    })
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ })).toHaveTextContent('Học kỳ 1')
    )
    fireEvent.change(screen.getByLabelText(/Tên sự kiện/), { target: { value: 'Đổi tên sự kiện' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Cập nhật sự kiện' })[0])
    await waitFor(() =>
      expect(fanpageAdminService.updateAdminEvent).toHaveBeenCalledWith(
        '10',
        expect.objectContaining({ name: 'Đổi tên sự kiện', allowSelfCheck })
      )
    )
  }
)

describe('event type chip selector', () => {
  it('selects an event type with one click and updates the live preview badge', async () => {
    vi.mocked(fanpageAdminService.getEventTypes).mockResolvedValueOnce([
      { id: 1, name: 'Tình nguyện' },
      { id: 2, name: 'Workshop' },
      { id: 3, name: 'Hội thảo' },
    ])

    open()

    const group = await screen.findByRole('radiogroup', { name: /Loại sự kiện/ })
    const radios = within(group).getAllByRole('radio')
    expect(radios).toHaveLength(3)
    expect(within(group).getByRole('radio', { name: 'Workshop' })).toHaveAttribute(
      'aria-checked',
      'false'
    )

    fireEvent.click(within(group).getByRole('radio', { name: 'Workshop' }))

    expect(within(group).getByRole('radio', { name: 'Workshop' })).toHaveAttribute(
      'aria-checked',
      'true'
    )
    const livePreview = within(screen.getByRole('complementary'))
    expect(livePreview.getByText('Workshop')).toBeInTheDocument()
  })

  it('collapses event types past 12 items with a "Xem thêm (+N)" toggle and keeps a selected tail item visible', async () => {
    const manyTypes = Array.from({ length: 15 }, (_, idx) => ({
      id: idx + 1,
      name: `Loại ${idx + 1}`,
    }))
    vi.mocked(fanpageAdminService.getEventTypes).mockResolvedValueOnce(manyTypes)

    open({ ...existing, eventTypeId: 14, eventTypeName: 'Loại 14' })

    const group = await screen.findByRole('radiogroup', { name: /Loại sự kiện/ })
    expect(within(group).getAllByRole('radio')).toHaveLength(13)
    expect(within(group).getByRole('radio', { name: 'Loại 14' })).toHaveAttribute(
      'aria-checked',
      'true'
    )
    expect(within(group).queryByRole('radio', { name: 'Loại 15' })).not.toBeInTheDocument()

    const expandButton = within(group).getByRole('button', { name: 'Xem thêm (+2)' })
    fireEvent.click(expandButton)

    expect(within(group).getAllByRole('radio')).toHaveLength(15)
    expect(within(group).getByRole('radio', { name: 'Loại 15' })).toBeInTheDocument()

    fireEvent.click(within(group).getByRole('button', { name: 'Thu gọn' }))
    expect(within(group).getAllByRole('radio')).toHaveLength(13)
  })
})

describe('event form smart defaults and quick chips', () => {
  it('auto-selects current active academic year and semester on create without marking dirty', async () => {
    vi.mocked(trainingPointsService.getAcademicYears).mockResolvedValueOnce([
      { id: 7, code: '2029 - 2030', isActive: false },
      { id: 8, code: '2030 - 2031', isActive: true },
    ])
    vi.mocked(trainingPointsService.getSemesters).mockResolvedValueOnce([
      { id: 1, number: 1, academicYearId: 7, status: 'ENDED' },
      { id: 2, number: 1, academicYearId: 8, status: 'ONGOING' },
    ])

    const view = open()

    await waitFor(() =>
      expect(screen.getByLabelText(/Năm học áp dụng/)).toHaveTextContent('2030 - 2031')
    )
    expect(screen.getByRole('combobox', { name: /Học kỳ áp dụng/ })).toHaveTextContent('Học kỳ 1')
    expect(screen.getByRole('button', { name: 'Chọn mục điểm rèn luyện' })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: 'Hủy bỏ' }))
    expect(view.onBack).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog', { name: 'Rời trang tạo sự kiện?' })).not.toBeInTheDocument()
  })

  it('auto-fills registration close date when event date is picked unless manually edited', () => {
    open()

    const dateHappenInput = screen.getByPlaceholderText('Chọn ngày diễn ra...')
    const dateCloseInput = screen.getByPlaceholderText('Ngày đóng cổng...')
    const timeCloseInput = screen.getByPlaceholderText('Giờ đóng')

    fireEvent.change(dateHappenInput, { target: { value: '2030-05-10' } })
    expect(dateCloseInput).toHaveValue('2030-05-09')
    expect(timeCloseInput).toHaveValue('23:59')

    fireEvent.change(dateCloseInput, { target: { value: '2030-05-08' } })
    fireEvent.change(dateHappenInput, { target: { value: '2030-05-15' } })
    expect(dateCloseInput).toHaveValue('2030-05-08')
  })

  it('fills capacity from quick preset chips and splits male/female quotas when enabling the limit switch', () => {
    open()

    const presetGroup = screen.getByRole('group', { name: 'Gợi ý số lượng tham gia' })
    fireEvent.click(within(presetGroup).getByRole('button', { name: '200' }))
    expect(screen.getByLabelText(/Tổng số người tham gia/)).toHaveValue(200)
    expect(within(presetGroup).getByRole('button', { name: '200' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )

    fireEvent.change(screen.getByLabelText(/Tổng số người tham gia/), { target: { value: '101' } })
    expect(within(presetGroup).getByRole('button', { name: '200' })).toHaveAttribute(
      'aria-pressed',
      'false'
    )

    fireEvent.click(screen.getByRole('switch', { name: 'Giới hạn số lượng nam/nữ' }))
    expect(screen.getByLabelText('Nam')).toHaveValue(50)
    expect(screen.getByLabelText('Nữ')).toHaveValue(51)
  })

  it('reflects male and female quotas in the live preview card only when the limit switch is enabled', () => {
    open()

    const presetGroup = screen.getByRole('group', { name: 'Gợi ý số lượng tham gia' })
    fireEvent.click(within(presetGroup).getByRole('button', { name: '200' }))
    const livePreview = within(screen.getByRole('complementary'))
    expect(livePreview.getByText('0/200 sinh viên')).toBeInTheDocument()

    const genderSwitch = screen.getByRole('switch', { name: 'Giới hạn số lượng nam/nữ' })
    fireEvent.click(genderSwitch)
    expect(livePreview.getAllByRole('img', { name: '100 nam, 100 nữ' }).length).toBeGreaterThan(0)
    expect(livePreview.getByText('0/200 sinh viên')).toBeInTheDocument()

    fireEvent.click(genderSwitch)
    expect(livePreview.getByText('0/200 sinh viên')).toBeInTheDocument()
    expect(livePreview.queryByRole('img', { name: '100 nam, 100 nữ' })).not.toBeInTheDocument()
  })
})
