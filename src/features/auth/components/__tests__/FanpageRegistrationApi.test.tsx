import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { FanpageRegistrationForm } from '../FanpageRegistrationForm'
import { apiClient } from '@/shared'
import { mediaService } from '@/shared/services/mediaService'
import { authService } from '../../services/authService'
vi.mock('@/shared', () => ({ apiClient: { post: vi.fn(), get: vi.fn() } }))
vi.mock('@/shared/services/mediaService', () => ({ mediaService: { uploadImage: vi.fn() } }))
vi.mock('../../services/authService', () => ({
  authService: {
    getFanpageRegistrationEligibility: vi.fn(),
  },
}))
beforeEach(() => {
  vi.resetAllMocks()
  URL.createObjectURL = vi.fn(() => 'blob:logo')
  URL.revokeObjectURL = vi.fn()
  HTMLElement.prototype.scrollIntoView = vi.fn()
  vi.mocked(mediaService.uploadImage).mockImplementation(async (_file, category) =>
    category === 'FANPAGE' ? 'https://cdn/logo.png' : 'https://cdn/proof.pdf'
  )
  vi.mocked(authService.getFanpageRegistrationEligibility).mockResolvedValue({ status: 'ELIGIBLE' })
})
function fillDraft() {
  fireEvent.change(screen.getByLabelText(/Tên fanpage/), { target: { value: 'CLB CTU' } })
  fireEvent.change(screen.getByLabelText('Logo fanpage'), {
    target: { files: [new File(['logo'], 'logo.png', { type: 'image/png' })] },
  })
  fireEvent.change(screen.getByLabelText('Minh chứng thành lập'), {
    target: { files: [new File(['proof'], 'proof.pdf', { type: 'application/pdf' })] },
  })
}

async function fill() {
  render(
    <MemoryRouter>
      <FanpageRegistrationForm />
    </MemoryRouter>
  )
  fillDraft()
  fireEvent.change(screen.getByLabelText(/Tên đơn vị trực tiếp/), {
    target: { value: 'Ban chủ nhiệm CLB' },
  })
  fireEvent.change(screen.getByLabelText(/Mô tả hoạt động/), {
    target: { value: 'Tổ chức hoạt động sinh viên' },
  })
  fireEvent.click(screen.getByRole('combobox', { name: /Loại hình tổ chức/ }))
  fireEvent.click(await screen.findByRole('option', { name: 'Câu lạc bộ / Đội / Nhóm' }))
  fireEvent.click(screen.getByRole('combobox', { name: /Đơn vị chủ quản/ }))
  fireEvent.click(await screen.findByRole('option', { name: 'Trường Đại học Cần Thơ' }))
}
it('uploads actual logo and a single proof, retaining uploaded URLs for a failed registration retry', async () => {
  vi.mocked(apiClient.post)
    .mockRejectedValueOnce({ response: { data: { message: 'Chưa đăng ký được.' } } })
    .mockResolvedValueOnce(undefined)
  await fill()
  fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu đăng ký' }))
  expect(await screen.findByText('Chưa đăng ký được.')).toBeInTheDocument()
  expect(apiClient.post).toHaveBeenCalledWith(
    '/fanpages/fanpage-admin/register',
    expect.objectContaining({
      name: 'CLB CTU',
      avatarUrl: 'https://cdn/logo.png',
      evidenceUrl: 'https://cdn/proof.pdf',
    })
  )
  fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu đăng ký' }))
  await waitFor(() => expect(apiClient.post).toHaveBeenCalledTimes(2))
  expect(mediaService.uploadImage).toHaveBeenCalledTimes(2)
  expect(screen.queryByRole('button', { name: 'Gửi yêu cầu đăng ký' })).not.toBeInTheDocument()
  expect(screen.getByText('Chờ duyệt')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Về fanpage của bạn' })).toBeInTheDocument()
})
it('does not register when evidence upload fails', async () => {
  vi.mocked(mediaService.uploadImage)
    .mockResolvedValueOnce('https://cdn/logo.png')
    .mockRejectedValueOnce(new Error('Tải minh chứng thất bại.'))
  await fill()
  fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu đăng ký' }))
  expect(await screen.findByText('Tải minh chứng thất bại.')).toBeInTheDocument()
  expect(apiClient.post).not.toHaveBeenCalled()
  expect(screen.getByText('proof.pdf')).toBeInTheDocument()
})

it('shows an inline notice and keeps the draft and files after returning from the profile form', async () => {
  vi.mocked(authService.getFanpageRegistrationEligibility).mockResolvedValueOnce({
    status: 'PROFILE_REQUIRED',
    reasonCode: 'FANPAGE_ADMIN_PROFILE_REQUIRED',
    requiresReauthentication: false,
  })
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<FanpageRegistrationForm />} />
        <Route path="/register/fanpage/profile" element={<Link to="/">Về form đăng ký</Link>} />
      </Routes>
    </MemoryRouter>
  )
  expect(await screen.findByText('Cần bổ sung hồ sơ người đại diện')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  fillDraft()
  fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu đăng ký' }))
  expect(mediaService.uploadImage).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Bổ sung hồ sơ' }))
  fireEvent.click(await screen.findByRole('link', { name: 'Về form đăng ký' }))
  expect(screen.getByLabelText(/Tên fanpage/)).toHaveValue('CLB CTU')
  expect(screen.getByRole('img', { name: 'Xem trước logo' })).toBeInTheDocument()
  expect(screen.getByText('proof.pdf')).toBeInTheDocument()
  expect(screen.getByText('Đã khôi phục bản nháp fanpage.')).toBeInTheDocument()
  await waitFor(() =>
    expect(screen.queryByText('Cần bổ sung hồ sơ người đại diện')).not.toBeInTheDocument()
  )
})

it('asks the user to choose the organization fields and highlights missing required fields', () => {
  render(
    <MemoryRouter>
      <FanpageRegistrationForm />
    </MemoryRouter>
  )
  expect(screen.getByRole('combobox', { name: /Loại hình tổ chức/ })).toHaveTextContent(
    'Chọn loại hình'
  )
  expect(screen.getByRole('combobox', { name: /Đơn vị chủ quản/ })).toHaveTextContent(
    'Chọn đơn vị chủ quản'
  )
  fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu đăng ký' }))
  expect(screen.getByLabelText(/Tên fanpage/)).toHaveFocus()
  expect(screen.getByText('Chọn logo fanpage.')).toBeInTheDocument()
  expect(apiClient.post).not.toHaveBeenCalled()
})

it('asks before leaving a changed draft and lets the user keep editing', async () => {
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<FanpageRegistrationForm />} />
        <Route path="/staff/fanpages" element={<h1>Trang fanpage của bạn</h1>} />
      </Routes>
    </MemoryRouter>
  )
  fillDraft()
  const backButton = screen.getByRole('button', { name: 'Fanpage của bạn' })
  fireEvent.click(backButton)
  expect(await screen.findByRole('dialog', { name: 'Rời trang đăng ký?' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục điền' }))
  expect(screen.getByLabelText(/Tên fanpage/)).toHaveValue('CLB CTU')
  expect(screen.getByText('proof.pdf')).toBeInTheDocument()

  fireEvent.click(backButton)
  fireEvent.click(await screen.findByRole('button', { name: 'Rời trang' }))
  expect(await screen.findByRole('heading', { name: 'Trang fanpage của bạn' })).toBeInTheDocument()
})

it('returns directly when the draft is untouched', () => {
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<FanpageRegistrationForm />} />
        <Route path="/staff/fanpages" element={<h1>Trang fanpage của bạn</h1>} />
      </Routes>
    </MemoryRouter>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Fanpage của bạn' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Trang fanpage của bạn' })).toBeInTheDocument()
})
