import * as Dialog from '@radix-ui/react-dialog'
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Crown,
  Eye,
  Loader2,
  LogOut,
  Mail,
  MoreHorizontal,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/shared/utils/cn'
import { resolveApiErrorMessage } from '@/shared/utils/apiError'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { useAuthStore } from '@/features/auth'
import { useUserFanpagesStore } from '@/features/fanpage/store/userFanpagesStore'
import { DateSortButton } from './DateSortButton'
import { sortByDate, type DateSortDirection } from '../utils/dateSort'
import { fanpageAdminService } from '../services/fanpageAdminService'
import type { FanpageInvitation, FanpageMember, FanpageSummary } from '../types/fanpageAdmin.types'

const EMPTY_MEMBERS: FanpageMember[] = []
const EMPTY_INVITATIONS: FanpageInvitation[] = []
const normalizeSearch = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
const errorMessage = (error: unknown) =>
  error
    ? resolveApiErrorMessage(error, 'Không thể thực hiện thao tác. Vui lòng thử lại.')
    : undefined
const formatDate = (value?: string) => {
  if (!value) return '—'
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return value
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function MemberDialog({
  title,
  children,
  onClose,
  busy = false,
  sheet = false,
  error,
  returnFocus,
}: {
  title: string
  children: ReactNode
  onClose: () => void
  busy?: boolean
  sheet?: boolean
  error?: string
  returnFocus: RefObject<HTMLElement | null>
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          aria-busy={busy}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            if (!document.querySelector('[role="dialog"]') && returnFocus.current?.isConnected)
              returnFocus.current.focus()
          }}
          className={cn(
            'fixed z-[61] flex max-h-[85dvh] flex-col gap-4 overflow-y-auto overscroll-contain border border-border bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl md:p-6',
            sheet
              ? 'inset-x-0 bottom-0 rounded-t-xl md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:w-[calc(100%-2rem)] md:max-w-sm md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl'
              : 'left-1/2 top-1/2 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl'
          )}
        >
          <div className="flex shrink-0 items-start justify-between gap-3">
            <Dialog.Title className="min-w-0 self-center break-words font-k2d text-lg font-semibold">
              {title}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                disabled={busy}
                className="h-11 w-11 shrink-0"
                aria-label={`Đóng ${title}`}
              >
                <X className="h-5 w-5" />
              </Button>
            </Dialog.Close>
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </p>
          )}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
function Action({
  children,
  onClick,
  danger = false,
  disabled = false,
}: {
  children: ReactNode
  onClick: () => void
  danger?: boolean
  disabled?: boolean
}) {
  return (
    <Button
      variant="ghost"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'h-auto min-h-11 w-full justify-start gap-3 whitespace-normal rounded-lg px-3 py-3 text-left text-sm font-medium',
        danger && 'text-destructive hover:bg-destructive/5 hover:text-destructive'
      )}
    >
      {children}
    </Button>
  )
}
function MemberAvatar({ member }: { member: FanpageMember }) {
  return member.avatarUrl ? (
    <img src={member.avatarUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
      {member.avatarText || member.fullName.slice(0, 2)}
    </span>
  )
}
export function FanpageMembersMobileView({
  currentFanpage,
  members: propMembers,
}: {
  currentFanpage?: FanpageSummary
  members?: FanpageMember[]
}) {
  const fanpageId = currentFanpage?.id || '1'
  return (
    <MembersWorkspace
      key={fanpageId}
      fanpageId={fanpageId}
      currentFanpage={currentFanpage}
      propMembers={propMembers}
    />
  )
}
function MembersWorkspace({
  fanpageId,
  currentFanpage,
  propMembers,
}: {
  fanpageId: string
  currentFanpage?: FanpageSummary
  propMembers?: FanpageMember[]
}) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const isMobile = useMediaQuery('(max-width: 767px)')
  const user = useAuthStore((state) => state.user)
  const memberKey = ['fanpage-members', fanpageId]
  const invitationKey = ['fanpage-invitations', fanpageId]
  const membersQuery = useQuery({
    queryKey: memberKey,
    queryFn: () => fanpageAdminService.getFanpageMembers(fanpageId),
    enabled: !propMembers,
  })
  const members = propMembers ?? membersQuery.data ?? EMPTY_MEMBERS
  const isSelf = (member: FanpageMember) =>
    Boolean(
      user &&
      (String(member.userId) === String(user.id) ||
        (member.email && member.email.toLowerCase() === user.email?.toLowerCase()))
    )
  const isAdmin =
    currentFanpage?.role === 'ADMIN' ||
    currentFanpage?.role === 'Quản trị viên' ||
    members.some((member) => member.role === 'ADMIN' && member.isActive && isSelf(member))
  const invitationsQuery = useQuery({
    queryKey: invitationKey,
    queryFn: () => fanpageAdminService.getFanpageInvitations(fanpageId),
    enabled: isAdmin,
  })
  const invitations = invitationsQuery.data ?? EMPTY_INVITATIONS
  const [tab, setTab] = useState<'MEMBERS' | 'INVITATIONS'>('MEMBERS')
  const [search, setSearch] = useState('')
  const [joinedSort, setJoinedSort] = useState<DateSortDirection>(null)
  const [invitedSort, setInvitedSort] = useState<DateSortDirection>(null)
  const [memberActions, setMemberActions] = useState<FanpageMember | null>(null)
  const [invitationActions, setInvitationActions] = useState<FanpageInvitation | null>(null)
  const [viewingMember, setViewingMember] = useState<FanpageMember | null>(null)
  const [removeTarget, setRemoveTarget] = useState<FanpageMember | null>(null)
  const [transferTarget, setTransferTarget] = useState<FanpageMember | null>(null)
  const [cancelTarget, setCancelTarget] = useState<FanpageInvitation | null>(null)
  const dialogOpener = useRef<HTMLElement | null>(null)
  const [headerActions, setHeaderActions] = useState(false)
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteError, setInviteError] = useState('')
  const [copiedEmail, setCopiedEmail] = useState('')
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  )
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current)
    },
    []
  )
  const notify = (type: 'success' | 'error', message: string) => {
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current)
    setFeedback({ type, message })
    if (type === 'success') feedbackTimer.current = setTimeout(() => setFeedback(null), 4500)
  }
  const reportError = (error: unknown) => notify('error', errorMessage(error)!)
  const refreshMembership = () => {
    for (const queryKey of [
      memberKey,
      ['admin-available-fanpages'],
      ['my-participating-fanpages'],
      ['my-fanpages'],
    ])
      void queryClient.invalidateQueries({ queryKey })
  }
  const updateMembers = (update: (members: FanpageMember[]) => FanpageMember[]) =>
    queryClient.setQueryData<FanpageMember[]>(memberKey, (previous) => update(previous ?? members))
  const removeMutation = useMutation({
    mutationFn: async (member: FanpageMember) => {
      if (!(await fanpageAdminService.removeFanpageMember(fanpageId, member.userId, member.email)))
        throw new Error('Không thể xóa thành viên. Vui lòng thử lại.')
    },
    onSuccess: (_, member) => {
      updateMembers((previous) => previous.filter((item) => item.id !== member.id))
      refreshMembership()
      setRemoveTarget(null)
      notify('success', `Đã xóa ${member.fullName} khỏi ban tổ chức.`)
    },
    onError: reportError,
  })
  const transferMutation = useMutation({
    mutationFn: async (member: FanpageMember) => {
      if (!(await fanpageAdminService.appointFanpageAdmin(fanpageId, member.email)))
        throw new Error('Không thể chuyển quyền quản trị viên.')
    },
    onSuccess: () => {
      refreshMembership()
      setTransferTarget(null)
      setTab('MEMBERS')
      notify('success', 'Đã chuyển quyền quản trị viên. Bạn hiện là cộng tác viên.')
    },
    onError: reportError,
  })
  const invitationMutation = useMutation({
    mutationFn: async ({
      invitation,
      action,
    }: {
      invitation: FanpageInvitation
      action: 'resend' | 'cancel'
    }) => {
      const ok =
        action === 'cancel'
          ? await fanpageAdminService.cancelFanpageInvitation(invitation.id)
          : await fanpageAdminService.inviteFanpageMember(fanpageId, invitation.email)
      if (!ok)
        throw new Error(
          action === 'cancel'
            ? 'Không thể hủy lời mời. Vui lòng thử lại.'
            : 'Không thể gửi lại lời mời. Vui lòng thử lại.'
        )
    },
    onSuccess: (_, { invitation, action }) => {
      if (action === 'cancel') {
        queryClient.setQueryData<FanpageInvitation[]>(invitationKey, (previous) =>
          (previous ?? invitations).filter((item) => item.id !== invitation.id)
        )
        setCancelTarget(null)
      }
      void queryClient.invalidateQueries({ queryKey: invitationKey })
      notify(
        'success',
        action === 'cancel' ? 'Đã hủy lời mời.' : `Đã gửi lại lời mời tới ${invitation.email}.`
      )
    },
    onError: reportError,
  })
  const sendMutation = useMutation({
    mutationFn: async (email: string) => {
      if (!(await fanpageAdminService.inviteFanpageMember(fanpageId, email)))
        throw new Error('Không thể gửi lời mời. Vui lòng thử lại.')
    },
    onSuccess: (_, email) => {
      void queryClient.invalidateQueries({ queryKey: invitationKey })
      setInviteOpen(false)
      setInviteEmail('')
      notify('success', `Đã gửi lời mời tới ${email}.`)
    },
    onError: reportError,
  })
  const leaveMutation = useMutation({
    mutationFn: async () => {
      if (!(await fanpageAdminService.leaveFanpage(fanpageId)))
        throw new Error('Không thể rời fanpage. Vui lòng thử lại.')
    },
    onSuccess: () => {
      useUserFanpagesStore.getState().removeFanpage(fanpageId)
      refreshMembership()
      setLeaveOpen(false)
      navigate('/')
    },
    onError: reportError,
  })
  const memberBusy = removeMutation.isPending || transferMutation.isPending
  const invitationBusy = invitationMutation.isPending || sendMutation.isPending
  const [suggestionTerm, setSuggestionTerm] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setSuggestionTerm(inviteEmail.trim()), 250)
    return () => clearTimeout(timer)
  }, [inviteEmail])
  const suggestionsQuery = useQuery({
    queryKey: ['fanpage-member-user-search', suggestionTerm],
    queryFn: () => fanpageAdminService.searchUsersForInvitation(suggestionTerm),
    enabled: inviteOpen && suggestionTerm.length >= 2,
  })
  const copyEmail = async (email: string) => {
    try {
      if (!email || !navigator.clipboard)
        throw new Error('Không thể sao chép email trên trình duyệt này.')
      await navigator.clipboard.writeText(email)
      setCopiedEmail(email)
      notify('success', `Đã sao chép ${email}.`)
    } catch (error) {
      reportError(error)
    }
  }
  const needle = normalizeSearch(search)
  const filteredMembers = members.filter((member) =>
    [member.fullName, member.email, member.staffId || ''].some((value) =>
      normalizeSearch(value).includes(needle)
    )
  )
  const filteredInvitations = invitations.filter((invitation) =>
    [invitation.name || '', invitation.email].some((value) =>
      normalizeSearch(value).includes(needle)
    )
  )
  const sortedMembers = sortByDate(filteredMembers, joinedSort, (member) => member.joinedAt)
  const sortedInvitations = sortByDate(
    filteredInvitations,
    invitedSort,
    (invitation) => invitation.invitedAt || invitation.createdAt
  )
  const adminCount = members.filter((member) => member.role === 'ADMIN').length
  const invitationPending = (invitation: FanpageInvitation) =>
    invitationMutation.isPending && invitationMutation.variables?.invitation.id === invitation.id
  const emptyState = (kind: 'members' | 'invitations') => (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-6 text-center text-sm">
      <p>
        {needle
          ? kind === 'members'
            ? 'Không tìm thấy thành viên phù hợp.'
            : 'Không tìm thấy lời mời phù hợp.'
          : kind === 'members'
            ? 'Chưa có thành viên.'
            : 'Chưa có lời mời nào.'}
      </p>
      {needle && (
        <Button variant="outline" onClick={() => setSearch('')} className="h-11">
          Xóa tìm kiếm
        </Button>
      )}
    </div>
  )
  const errorState = (kind: 'members' | 'invitations') => (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-6 text-center text-sm"
    >
      <p>Không tải được danh sách {kind === 'members' ? 'thành viên' : 'lời mời'}.</p>
      <Button
        variant="outline"
        className="h-11"
        onClick={() =>
          void (kind === 'members' ? membersQuery.refetch() : invitationsQuery.refetch())
        }
      >
        Thử lại
      </Button>
    </div>
  )
  const loadingState = (
    <div role="status" aria-label="Đang tải danh sách" className="flex flex-col gap-3">
      {[0, 1, 2].map((id) => (
        <Skeleton key={id} className="h-24 rounded-xl" />
      ))}
    </div>
  )
  return (
    <div
      className="flex min-w-0 flex-col gap-4 text-left"
      onClickCapture={(event) => {
        if (
          headerActions ||
          memberActions ||
          invitationActions ||
          viewingMember ||
          removeTarget ||
          transferTarget ||
          cancelTarget ||
          leaveOpen ||
          inviteOpen
        )
          return
        const button = event.target instanceof Element ? event.target.closest('button') : null
        if (button instanceof HTMLElement) dialogOpener.current = button
      }}
    >
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <h1 className="font-k2d text-xl font-bold text-foreground sm:text-2xl">
            Thành viên ban tổ chức
          </h1>
          {isMobile && (
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 shrink-0 bg-transparent"
              aria-label="Tùy chọn khác"
              onClick={() => setHeaderActions(true)}
            >
              <MoreHorizontal className="h-5 w-5" />
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Button
              className="h-11 flex-1 gap-2 sm:flex-initial"
              onClick={() => {
                sendMutation.reset()
                setInviteError('')
                setInviteOpen(true)
              }}
            >
              <Mail className="h-4 w-4" />
              Mời thành viên
            </Button>
          )}
          {!isMobile && (
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 bg-transparent"
              aria-label="Tùy chọn khác"
              onClick={() => setHeaderActions(true)}
            >
              <MoreHorizontal className="h-5 w-5" />
            </Button>
          )}
        </div>
      </header>
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={cn(
            'flex items-center gap-2 rounded-lg border p-3 text-sm',
            feedback.type === 'error'
              ? 'border-destructive/30 bg-destructive/5 text-destructive'
              : 'border-emerald-300/50 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
          )}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0" />
          ) : (
            <AlertCircle className="h-5 w-5 shrink-0" />
          )}
          <span className="min-w-0 flex-1 break-words">{feedback.message}</span>
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 shrink-0"
            aria-label="Đóng thông báo"
            onClick={() => setFeedback(null)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}
      {isAdmin && (
        <div
          role="group"
          aria-label="Danh sách thành viên và lời mời"
          className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 sm:w-fit"
        >
          <Button
            variant="ghost"
            aria-pressed={tab === 'MEMBERS'}
            onClick={() => setTab('MEMBERS')}
            className={cn(
              'h-11 px-3 text-sm',
              tab === 'MEMBERS' && 'bg-background shadow-sm hover:bg-background'
            )}
          >
            Thành viên ({members.length})
          </Button>
          <Button
            variant="ghost"
            aria-pressed={tab === 'INVITATIONS'}
            onClick={() => setTab('INVITATIONS')}
            className={cn(
              'h-11 px-3 text-sm',
              tab === 'INVITATIONS' && 'bg-background shadow-sm hover:bg-background'
            )}
          >
            {isMobile ? 'Lời mời' : 'Lời mời qua email'} ({invitations.length})
          </Button>
        </div>
      )}
      <div className="relative w-full sm:max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label={tab === 'MEMBERS' ? 'Tìm thành viên' : 'Tìm lời mời'}
          placeholder={
            tab === 'MEMBERS' ? 'Tìm theo tên, email, MSSV...' : 'Tìm lời mời theo tên, email...'
          }
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-11 pl-9 pr-12 text-base md:text-sm"
        />
        {search && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-0 top-0 h-11 w-11"
            aria-label="Xóa tìm kiếm"
            onClick={() => setSearch('')}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
      {needle ? (
        <p role="status" className="text-sm text-muted-foreground">
          Tìm thấy{' '}
          {tab === 'MEMBERS'
            ? `${filteredMembers.length} thành viên`
            : `${filteredInvitations.length} lời mời`}
        </p>
      ) : tab === 'MEMBERS' ? (
        <p className="text-xs text-muted-foreground">
          {adminCount} quản trị viên · {members.length - adminCount} cộng tác viên
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">{invitations.length} lời mời đang chờ</p>
      )}
      {tab === 'MEMBERS' ? (
        membersQuery.isError && !propMembers ? (
          errorState('members')
        ) : membersQuery.isLoading && !propMembers ? (
          loadingState
        ) : sortedMembers.length === 0 ? (
          emptyState('members')
        ) : (
          <div className="flex min-w-0 flex-col gap-2.5 md:overflow-x-auto">
            {!isMobile && (
              <div className="grid min-w-[760px] grid-cols-[2fr_2fr_1.2fr_1fr_44px] items-center gap-3 px-4 text-xs text-muted-foreground">
                <span>Thành viên</span>
                <span>Liên hệ</span>
                <span>Vai trò</span>
                <DateSortButton
                  label="Ngày tham gia"
                  direction={joinedSort}
                  onChange={setJoinedSort}
                />
                <span />
              </div>
            )}
            {sortedMembers.map((member) => (
              <article
                key={member.id}
                className={cn(
                  'flex items-center gap-2 rounded-xl border border-border bg-card p-3.5',
                  !isMobile && 'grid min-w-[760px] grid-cols-[2fr_2fr_1.2fr_1fr_44px] gap-3 px-4'
                )}
              >
                <Button
                  variant="ghost"
                  className="h-auto min-h-11 min-w-0 flex-1 justify-start gap-3 whitespace-normal p-0 text-left hover:bg-transparent"
                  aria-label={`Xem thông tin ${member.fullName}`}
                  onClick={() => setViewingMember(member)}
                >
                  <MemberAvatar member={member} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="line-clamp-2 break-words text-sm font-semibold">
                      {member.fullName}
                      {isSelf(member) && (
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                          (Bạn)
                        </span>
                      )}
                    </span>
                    {isMobile && (
                      <span className="truncate text-xs font-normal text-muted-foreground">
                        {member.email || 'Chưa cập nhật email'}
                      </span>
                    )}
                    {isMobile && (
                      <span className="flex flex-wrap items-center gap-2 text-xs font-normal">
                        <span className="text-muted-foreground">
                          {member.role === 'ADMIN' ? 'Quản trị viên' : 'Cộng tác viên'}
                        </span>
                        {member.isActive === false && (
                          <span className="font-medium text-destructive">Bị khóa</span>
                        )}
                      </span>
                    )}
                  </span>
                </Button>
                {!isMobile && (
                  <>
                    <div className="min-w-0 text-xs">
                      <p className="truncate">{member.email || '—'}</p>
                      <p className="text-muted-foreground">{member.phone || '—'}</p>
                    </div>
                    <div className="flex flex-col gap-1 text-xs">
                      <span>{member.role === 'ADMIN' ? 'Quản trị viên' : 'Cộng tác viên'}</span>
                      {member.isActive === false && (
                        <span className="text-destructive">Bị khóa</span>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(member.joinedAt)}
                    </span>
                  </>
                )}
                {member.role !== 'ADMIN' ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={memberBusy}
                    className="h-11 w-11 shrink-0 bg-transparent"
                    aria-label={`Tùy chọn cho ${member.fullName}`}
                    onClick={() => setMemberActions(member)}
                  >
                    <MoreHorizontal className="h-5 w-5" />
                  </Button>
                ) : (
                  !isMobile && <span />
                )}
              </article>
            ))}
          </div>
        )
      ) : invitationsQuery.isError ? (
        errorState('invitations')
      ) : invitationsQuery.isLoading ? (
        loadingState
      ) : sortedInvitations.length === 0 ? (
        emptyState('invitations')
      ) : (
        <div className="flex flex-col gap-2.5">
          <div className="flex justify-end">
            <DateSortButton
              label="Thời gian gửi"
              direction={invitedSort}
              onChange={setInvitedSort}
            />
          </div>
          {sortedInvitations.map((invitation) => (
            <article
              key={invitation.id}
              aria-busy={invitationPending(invitation)}
              className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 flex-col gap-1">
                <p className="break-words text-sm font-semibold">
                  {invitation.name || invitation.email}
                </p>
                {invitation.name && invitation.name !== invitation.email && (
                  <p className="break-all text-xs text-muted-foreground">{invitation.email}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {invitation.invitedBy && `Mời bởi ${invitation.invitedBy} · `}
                  {formatDate(invitation.invitedAt || invitation.createdAt)}
                </p>
                <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Chờ phản hồi
                </span>
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-border pt-2 sm:shrink-0 sm:border-0 sm:pt-0">
                <Button
                  variant="outline"
                  disabled={invitationBusy}
                  className="h-11 flex-1 gap-2 sm:flex-initial"
                  onClick={() => {
                    if (!invitationBusy) invitationMutation.mutate({ invitation, action: 'resend' })
                  }}
                >
                  {invitationPending(invitation) &&
                  invitationMutation.variables?.action === 'resend' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RotateCcw className="h-4 w-4" />
                  )}
                  {invitationPending(invitation) &&
                  invitationMutation.variables?.action === 'resend'
                    ? 'Đang gửi lại...'
                    : 'Gửi lại'}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={invitationBusy}
                  className="h-11 w-11 shrink-0"
                  aria-label={`Tùy chọn lời mời ${invitation.email}`}
                  onClick={() => setInvitationActions(invitation)}
                >
                  <MoreHorizontal className="h-5 w-5" />
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
      {headerActions && (
        <MemberDialog
          returnFocus={dialogOpener}
          title="Tùy chọn fanpage"
          sheet
          onClose={() => setHeaderActions(false)}
        >
          <Action
            danger
            onClick={() => {
              setHeaderActions(false)
              leaveMutation.reset()
              setLeaveOpen(true)
            }}
          >
            <LogOut className="h-5 w-5 shrink-0" />
            Rời khỏi Fanpage
          </Action>
        </MemberDialog>
      )}
      {memberActions && (
        <MemberDialog
          returnFocus={dialogOpener}
          title={memberActions.fullName}
          sheet
          onClose={() => setMemberActions(null)}
        >
          <div className="flex flex-col gap-1">
            <Action
              onClick={() => {
                setViewingMember(memberActions)
                setMemberActions(null)
              }}
            >
              <Eye className="h-5 w-5 shrink-0" />
              Xem thông tin liên hệ
            </Action>
            <Action
              disabled={!memberActions.email}
              onClick={() => {
                void copyEmail(memberActions.email)
                setMemberActions(null)
              }}
            >
              <Copy className="h-5 w-5 shrink-0" />
              Sao chép email
            </Action>
          </div>
          {isAdmin && !isSelf(memberActions) && (
            <div className="flex flex-col gap-1 border-t border-border pt-3">
              <Action
                disabled={memberBusy || memberActions.isActive === false}
                onClick={() => {
                  transferMutation.reset()
                  setTransferTarget(memberActions)
                  setMemberActions(null)
                }}
              >
                <Crown className="h-5 w-5 shrink-0" />
                Chuyển quyền quản trị viên
              </Action>
              <Action
                danger
                disabled={memberBusy}
                onClick={() => {
                  removeMutation.reset()
                  setRemoveTarget(memberActions)
                  setMemberActions(null)
                }}
              >
                <Trash2 className="h-5 w-5 shrink-0" />
                Xóa khỏi ban tổ chức
              </Action>
            </div>
          )}
          {isSelf(memberActions) && (
            <div className="border-t border-border pt-3">
              <Action
                danger
                onClick={() => {
                  leaveMutation.reset()
                  setMemberActions(null)
                  setLeaveOpen(true)
                }}
              >
                <LogOut className="h-5 w-5 shrink-0" />
                Rời khỏi ban tổ chức
              </Action>
            </div>
          )}
        </MemberDialog>
      )}
      {invitationActions && (
        <MemberDialog
          returnFocus={dialogOpener}
          title={invitationActions.email}
          sheet
          onClose={() => setInvitationActions(null)}
        >
          <Action
            onClick={() => {
              void copyEmail(invitationActions.email)
              setInvitationActions(null)
            }}
          >
            <Copy className="h-5 w-5 shrink-0" />
            {copiedEmail === invitationActions.email ? 'Đã sao chép email' : 'Sao chép email'}
          </Action>
          <div className="border-t border-border pt-3">
            <Action
              danger
              disabled={invitationBusy}
              onClick={() => {
                invitationMutation.reset()
                setCancelTarget(invitationActions)
                setInvitationActions(null)
              }}
            >
              <Trash2 className="h-5 w-5 shrink-0" />
              Hủy lời mời
            </Action>
          </div>
        </MemberDialog>
      )}
      {viewingMember && (
        <MemberDialog
          returnFocus={dialogOpener}
          title="Thông tin liên hệ thành viên"
          onClose={() => setViewingMember(null)}
        >
          <div className="flex items-center gap-3">
            <MemberAvatar member={viewingMember} />
            <p className="min-w-0 break-words text-sm font-semibold">{viewingMember.fullName}</p>
          </div>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 rounded-lg bg-muted/30 p-3 text-sm">
            <dt className="text-muted-foreground">Email</dt>
            <dd className="flex min-w-0 items-center justify-end gap-1">
              <span className="min-w-0 break-all text-right">
                {viewingMember.email || 'Chưa cập nhật'}
              </span>
              {viewingMember.email && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11 shrink-0"
                  aria-label="Sao chép email"
                  onClick={() => void copyEmail(viewingMember.email)}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              )}
            </dd>
            <dt className="text-muted-foreground">Số điện thoại</dt>
            <dd className="break-words text-right">{viewingMember.phone || 'Chưa cập nhật'}</dd>
            <dt className="text-muted-foreground">Vai trò</dt>
            <dd className="text-right">
              {viewingMember.role === 'ADMIN' ? 'Quản trị viên' : 'Cộng tác viên'}
            </dd>
            <dt className="text-muted-foreground">Trạng thái</dt>
            <dd className="text-right">
              {viewingMember.isActive === false ? 'Bị khóa' : 'Đang hoạt động'}
            </dd>
            <dt className="text-muted-foreground">Ngày tham gia</dt>
            <dd className="text-right">{formatDate(viewingMember.joinedAt)}</dd>
          </dl>
          {viewingMember.email && (
            <a
              href={`mailto:${viewingMember.email}`}
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-medium"
            >
              <Mail className="h-4 w-4" />
              Gửi email
            </a>
          )}
        </MemberDialog>
      )}
      {removeTarget && (
        <MemberDialog
          returnFocus={dialogOpener}
          title="Xóa thành viên"
          busy={removeMutation.isPending}
          error={errorMessage(removeMutation.error)}
          onClose={() => setRemoveTarget(null)}
        >
          <p className="text-sm">
            Xóa <strong>{removeTarget.fullName}</strong> khỏi ban tổ chức fanpage?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={removeMutation.isPending}
              className="h-11"
              onClick={() => setRemoveTarget(null)}
            >
              Hủy
            </Button>
            <Button
              variant="destructive"
              disabled={removeMutation.isPending}
              className="h-11 gap-2"
              onClick={() => {
                if (!removeMutation.isPending) removeMutation.mutate(removeTarget)
              }}
            >
              {removeMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {removeMutation.isPending ? 'Đang xóa...' : 'Xóa thành viên'}
            </Button>
          </div>
        </MemberDialog>
      )}
      {cancelTarget && (
        <MemberDialog
          returnFocus={dialogOpener}
          title="Hủy lời mời"
          busy={invitationMutation.isPending}
          error={errorMessage(invitationMutation.error)}
          onClose={() => setCancelTarget(null)}
        >
          <p className="break-words text-sm">
            Hủy lời mời đã gửi tới <strong className="break-all">{cancelTarget.email}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={invitationMutation.isPending}
              className="h-11"
              onClick={() => setCancelTarget(null)}
            >
              Giữ lời mời
            </Button>
            <Button
              variant="destructive"
              disabled={invitationMutation.isPending}
              className="h-11 gap-2"
              onClick={() => {
                if (!invitationMutation.isPending)
                  invitationMutation.mutate({ invitation: cancelTarget, action: 'cancel' })
              }}
            >
              {invitationMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {invitationMutation.isPending ? 'Đang hủy...' : 'Hủy lời mời'}
            </Button>
          </div>
        </MemberDialog>
      )}
      {transferTarget && (
        <MemberDialog
          returnFocus={dialogOpener}
          title="Chuyển quyền quản trị viên"
          busy={transferMutation.isPending}
          error={errorMessage(transferMutation.error)}
          onClose={() => setTransferTarget(null)}
        >
          <p className="text-sm">
            <strong>{transferTarget.fullName}</strong> sẽ trở thành quản trị viên fanpage. Bạn sẽ
            chuyển sang vai trò cộng tác viên.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={transferMutation.isPending}
              className="h-11"
              onClick={() => setTransferTarget(null)}
            >
              Hủy
            </Button>
            <Button
              disabled={transferMutation.isPending}
              className="h-11 gap-2"
              onClick={() => {
                if (!transferMutation.isPending) transferMutation.mutate(transferTarget)
              }}
            >
              {transferMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {transferMutation.isPending ? 'Đang chuyển...' : 'Xác nhận chuyển quyền'}
            </Button>
          </div>
        </MemberDialog>
      )}
      {leaveOpen && (
        <MemberDialog
          returnFocus={dialogOpener}
          title="Rời khỏi ban tổ chức Fanpage"
          busy={leaveMutation.isPending}
          error={errorMessage(leaveMutation.error)}
          onClose={() => setLeaveOpen(false)}
        >
          <p className="text-sm">
            {isAdmin
              ? 'Bạn cần chuyển quyền quản trị viên cho một cộng tác viên trước khi rời fanpage.'
              : 'Bạn sẽ không còn quyền quản lý sự kiện của fanpage này.'}
          </p>
          {!isAdmin && (
            <Button
              variant="destructive"
              disabled={leaveMutation.isPending}
              className="h-11 gap-2 self-end"
              onClick={() => {
                if (!leaveMutation.isPending) leaveMutation.mutate()
              }}
            >
              {leaveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {leaveMutation.isPending ? 'Đang rời...' : 'Xác nhận rời khỏi'}
            </Button>
          )}
        </MemberDialog>
      )}
      {inviteOpen && (
        <MemberDialog
          returnFocus={dialogOpener}
          title="Mời thành viên qua Email"
          busy={sendMutation.isPending}
          error={inviteError || errorMessage(sendMutation.error)}
          onClose={() => setInviteOpen(false)}
        >
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (sendMutation.isPending) return
              const email = inviteEmail.trim().toLowerCase()
              if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                setInviteError('Vui lòng chọn tài khoản hoặc nhập email hợp lệ.')
                return
              }
              if (members.some((member) => member.email.toLowerCase() === email)) {
                setInviteError('Người này đã là thành viên ban tổ chức.')
                return
              }
              if (invitations.some((invitation) => invitation.email.toLowerCase() === email)) {
                setInviteError('Đã có lời mời đang chờ phản hồi cho email này.')
                return
              }
              setInviteError('')
              sendMutation.mutate(email)
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="fanpage-invite-email">Email người được mời</Label>
              <Input
                id="fanpage-invite-email"
                inputMode="email"
                autoFocus
                autoComplete="off"
                required
                disabled={sendMutation.isPending}
                value={inviteEmail}
                placeholder="Nhập tên, MSSV hoặc email CTU..."
                onChange={(event) => {
                  setInviteEmail(event.target.value)
                  setInviteError('')
                  sendMutation.reset()
                }}
                className="h-11 text-base md:text-sm"
              />
            </div>
            {suggestionsQuery.isFetching && (
              <p role="status" className="text-sm text-muted-foreground">
                Đang tìm tài khoản...
              </p>
            )}
            {!suggestionsQuery.isError && Boolean(suggestionsQuery.data?.length) && (
              <div className="flex max-h-48 flex-col gap-1 overflow-y-auto rounded-lg border border-border p-1">
                {suggestionsQuery.data?.map((suggestion) => (
                  <Button
                    key={suggestion.id}
                    variant="ghost"
                    type="button"
                    disabled={sendMutation.isPending}
                    className="h-auto min-h-11 justify-start whitespace-normal px-3 py-2 text-left"
                    onClick={() => {
                      setInviteEmail(suggestion.email)
                      setInviteError('')
                    }}
                  >
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="text-sm">{suggestion.fullName}</span>
                      <span className="break-all text-xs font-normal text-muted-foreground">
                        {suggestion.email}
                      </span>
                    </span>
                  </Button>
                ))}
              </div>
            )}
            <Button
              type="submit"
              disabled={!inviteEmail.trim() || sendMutation.isPending}
              className="h-11 gap-2 self-end"
            >
              {sendMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {sendMutation.isPending ? 'Đang gửi...' : 'Gửi lời mời'}
            </Button>
          </form>
        </MemberDialog>
      )}
    </div>
  )
}
