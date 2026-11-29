import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { FanpageMembersView } from '../FanpageMembersView'
import { fanpageAdminService } from '../../services/fanpageAdminService'
import type {
  FanpageInvitation,
  FanpageMember,
  FanpageSummary,
} from '../../types/fanpageAdmin.types'

vi.mock('@/features/auth', () => ({
  useAuthStore: (select: (value: unknown) => unknown) =>
    select({ user: { id: '1', email: 'admin@ctu.edu.vn' } }),
}))
vi.mock('../../services/fanpageAdminService', () => ({
  fanpageAdminService: {
    getFanpageMembers: vi.fn(),
    getFanpageInvitations: vi.fn(),
    cancelFanpageInvitation: vi.fn(),
    removeFanpageMember: vi.fn(),
    appointFanpageAdmin: vi.fn(),
    inviteFanpageMember: vi.fn(),
    searchUsersForInvitation: vi.fn().mockResolvedValue([]),
  },
}))
const member: FanpageMember = {
  id: '2',
  userId: '2',
  fullName: 'Đặng Thùy Linh',
  email: 'linh@ctu.edu.vn',
  avatarText: 'TL',
  role: 'COLLABORATOR',
  title: 'Cộng tác viên',
  joinedAt: '2026-11-01',
  isActive: true,
}
const admin: FanpageMember = {
  ...member,
  id: '1',
  userId: '1',
  fullName: 'Quản trị viên',
  email: 'admin@ctu.edu.vn',
  role: 'ADMIN',
}
const invitation: FanpageInvitation = {
  id: '8',
  email: 'an@ctu.edu.vn',
  name: 'Nguyễn Văn An',
  role: 'COLLABORATOR',
  status: 'PENDING',
  invitedAt: '2026-11-20',
}
const originalMatchMedia = window.matchMedia
beforeEach(() => {
  vi.clearAllMocks()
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
  vi.mocked(fanpageAdminService.getFanpageMembers).mockResolvedValue([admin, member])
  vi.mocked(fanpageAdminService.getFanpageInvitations).mockResolvedValue([invitation])
})
afterEach(() => {
  cleanup()
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: originalMatchMedia,
  })
})
function open() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <FanpageMembersView currentFanpage={{ id: '7', role: 'ADMIN' } as FanpageSummary} />
      </QueryClientProvider>
    </MemoryRouter>
  )
  return client
}
async function openInvitations() {
  await screen.findByText(member.fullName)
  fireEvent.click(screen.getByRole('button', { name: /^Lời mời/ }))
  await screen.findByText(invitation.name!)
}
async function openMemberActions() {
  fireEvent.click(await screen.findByRole('button', { name: `Tùy chọn cho ${member.fullName}` }))
  return screen.getByRole('dialog', { name: member.fullName })
}
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
describe('fanpage member management', () => {
  it.each([768, 1024])('retains the original member screen at %dpx', async (width) => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches: query.includes('767px') && width <= 767,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    })
    open()
    expect(
      await screen.findByRole('heading', { name: 'Quản lý thành viên ban tổ chức' })
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ngày tham gia: chưa sắp xếp' })).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Thành viên ban tổ chức' })
    ).not.toBeInTheDocument()
  })

  it('finds accented names without accents while keeping the tab total stable', async () => {
    open()
    await screen.findByText(member.fullName)
    fireEvent.change(screen.getByRole('textbox', { name: 'Tìm thành viên' }), {
      target: { value: 'dang thuy linh' },
    })
    expect(screen.getByText(member.fullName)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Thành viên (2)' })).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent('Tìm thấy 1 thành viên')
    fireEvent.change(screen.getByRole('textbox', { name: 'Tìm thành viên' }), {
      target: { value: 'khong ton tai' },
    })
    expect(screen.getByText('Không tìm thấy thành viên phù hợp.')).toBeVisible()
    fireEvent.click(screen.getByText('Xóa tìm kiếm', { selector: 'button' }))
    expect(screen.getByText(member.fullName)).toBeVisible()
  })
  it('shows a named action sheet and requires confirmation before removal', async () => {
    const pending = deferred<boolean>()
    vi.mocked(fanpageAdminService.removeFanpageMember).mockReturnValueOnce(pending.promise)
    open()
    const sheet = await openMemberActions()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Xóa khỏi ban tổ chức' }))
    expect(fanpageAdminService.removeFanpageMember).not.toHaveBeenCalled()
    const confirm = screen.getByRole('dialog', { name: 'Xóa thành viên' })
    fireEvent.click(within(confirm).getByRole('button', { name: 'Xóa thành viên' }))
    expect(await within(confirm).findByRole('button', { name: 'Đang xóa...' })).toBeDisabled()
    pending.resolve(false)
    await within(confirm).findByRole('alert')
    expect(screen.getByRole('dialog', { name: 'Xóa thành viên' })).toBeVisible()
    fireEvent.click(within(confirm).getByRole('button', { name: 'Hủy' }))
    expect(screen.getByText(member.fullName)).toBeVisible()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: `Tùy chọn cho ${member.fullName}` })).toHaveFocus()
    )
  })
  it('retains the invitation when cancellation fails', async () => {
    vi.mocked(fanpageAdminService.cancelFanpageInvitation).mockResolvedValueOnce(false)
    const client = open()
    await openInvitations()
    expect(screen.queryByRole('button', { name: 'Xác nhận' })).not.toBeInTheDocument()
    expect(screen.getByText('Chờ phản hồi')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: `Tùy chọn lời mời ${invitation.email}` }))
    fireEvent.click(screen.getByRole('button', { name: 'Hủy lời mời' }))
    const confirm = screen.getByRole('dialog', { name: 'Hủy lời mời' })
    fireEvent.click(within(confirm).getByRole('button', { name: 'Hủy lời mời' }))
    await within(confirm).findByRole('alert')
    expect(client.getQueryData(['fanpage-invitations', '7'])).toEqual([invitation])
    fireEvent.click(within(confirm).getByRole('button', { name: 'Giữ lời mời' }))
    expect(screen.getByText(invitation.name!)).toBeVisible()
  })
  it('removes an invitation only after cancellation succeeds', async () => {
    const pending = deferred<boolean>()
    vi.mocked(fanpageAdminService.cancelFanpageInvitation).mockReturnValueOnce(pending.promise)
    const client = open()
    await openInvitations()
    fireEvent.click(screen.getByRole('button', { name: `Tùy chọn lời mời ${invitation.email}` }))
    fireEvent.click(screen.getByRole('button', { name: 'Hủy lời mời' }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Hủy lời mời' })).getByRole('button', {
        name: 'Hủy lời mời',
      })
    )
    expect(client.getQueryData(['fanpage-invitations', '7'])).toEqual([invitation])
    vi.mocked(fanpageAdminService.getFanpageInvitations).mockResolvedValue([])
    pending.resolve(true)
    expect(await screen.findByText('Chưa có lời mời nào.')).toBeVisible()
    expect(client.getQueryData(['fanpage-invitations', '7'])).toEqual([])
  })
  it('disables resend while pending and sends only one request', async () => {
    const pending = deferred<boolean>()
    vi.mocked(fanpageAdminService.inviteFanpageMember).mockReturnValueOnce(pending.promise)
    open()
    await openInvitations()
    fireEvent.click(screen.getByRole('button', { name: 'Gửi lại' }))
    const busy = await screen.findByRole('button', { name: 'Đang gửi lại...' })
    expect(busy).toBeDisabled()
    fireEvent.click(busy)
    expect(fanpageAdminService.inviteFanpageMember).toHaveBeenCalledExactlyOnceWith(
      '7',
      invitation.email
    )
    pending.resolve(true)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Gửi lại' })).toBeEnabled())
  })
  it('keeps transfer confirmation open and disables it until the server responds', async () => {
    const pending = deferred<boolean>()
    vi.mocked(fanpageAdminService.appointFanpageAdmin).mockReturnValueOnce(pending.promise)
    open()
    fireEvent.click(
      within(await openMemberActions()).getByRole('button', { name: 'Chuyển quyền quản trị viên' })
    )
    const confirm = screen.getByRole('dialog', { name: 'Chuyển quyền quản trị viên' })
    fireEvent.click(within(confirm).getByRole('button', { name: 'Xác nhận chuyển quyền' }))
    expect(await within(confirm).findByRole('button', { name: 'Đang chuyển...' })).toBeDisabled()
    pending.reject(new Error('Không thể chuyển quyền.'))
    await within(confirm).findByRole('alert')
    expect(within(confirm).getByRole('button', { name: 'Xác nhận chuyển quyền' })).toBeEnabled()
  })
})
