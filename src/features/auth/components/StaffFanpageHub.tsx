import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Plus, Mail, Building2 as FanpageIcon, Search } from 'lucide-react'
import { useQuery, useMutation, useMutationState, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/shared'
import { matchesPageSearch } from '@/shared/components/layout/MobileSubpageHeader'
import { resolveApiErrorMessage } from '@/shared/utils/apiError'
import { profileService } from '@/features/profile'
import { useNotificationStream } from '@/features/notifications/hooks/useNotifications'
import { authService } from '../services/authService'
import { useAuthStore } from '../store/authStore'
import { getAccountHomePath, isStudentUser } from '../utils/authUtils'
import logoImg from '@/assets/logo.svg'
import { StudentNavigationDrawer } from '@/shared/components/layout/StudentNavigationDrawer'
import { headerBrandClassName } from '@/shared/components/layout/headerStyles'
import { FanpageHubAccountMenu } from './FanpageHubAccountMenu'
import { notify } from '@/shared/lib/notify'
import './FanpageChoiceCard.css'

function getFanpageRoleBadge(role?: string) {
  const normalized = (role || 'ADMIN').toUpperCase()
  if (
    normalized.includes('ADMIN') ||
    normalized.includes('QUẢN TRỊ') ||
    normalized.includes('OWNER') ||
    normalized.includes('TRƯỞNG')
  ) {
    return {
      label: 'Quản trị viên',
      className: 'bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-200',
    }
  }
  if (
    normalized.includes('MOD') ||
    normalized.includes('BIÊN TẬP') ||
    normalized.includes('EDITOR') ||
    normalized.includes('PHÓ')
  ) {
    return {
      label: 'Biên tập viên',
      className: 'bg-violet-50 text-violet-800 dark:bg-violet-950/50 dark:text-violet-200',
    }
  }
  return {
    label: role && role !== 'MEMBER' ? role : 'Thành viên',
    className: 'bg-muted text-foreground/80',
  }
}

interface FanpageInvitation {
  id: string
  name: string
  inviter: string
  role?: string
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED'
  avatarUrl?: string
}

interface JoinedFanpage {
  id: string
  name: string
  orgName?: string
  role?: string
  avatarUrl?: string
}

const normalizeFanpageLabel = (value: string) =>
  value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi')

const invitationResponseKey = ['staff-fanpage-invitation-response']

export const StaffFanpageHub: React.FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, clearAuth } = useAuthStore()
  useNotificationStream()
  const [responseErrors, setResponseErrors] = useState<Partial<Record<string, string>>>({})
  const [search, setSearch] = useState('')

  // Fetch real profile from backend to ensure avatar is loaded and fresh
  const { data: staffProfile } = useQuery({
    queryKey: ['profile', 'me', user?.id, 'staff'],
    queryFn: () => profileService.getMyStaffProfile(),
    enabled: Boolean(user?.email && user.isProfileComplete !== false),
  })

  React.useEffect(() => {
    if (staffProfile?.avatarUrl && staffProfile.avatarUrl !== user?.avatarUrl) {
      useAuthStore.getState().updateUser({
        avatarUrl: staffProfile.avatarUrl,
        name: staffProfile.fullName || user?.name,
      })
    }
  }, [staffProfile, user?.avatarUrl, user?.name])

  const handleLogout = async () => {
    try {
      await authService.logout()
    } catch {
      // Proceed even if network request fails
    } finally {
      queryClient.clear()
      clearAuth()
      navigate('/login', { replace: true })
    }
  }

  const {
    data: invitations = [],
    isError: isInvitationsError,
    refetch: refetchInvitations,
  } = useQuery<FanpageInvitation[]>({
    queryKey: ['staff-fanpage-invitations'],
    queryFn: async () => {
      const res: any = await apiClient.get('/fanpage-member-invitations/me')
      const list = Array.isArray(res) ? res : res?.data || []
      return list.map((inv: any) => ({
        ...inv,
        id: String(inv.id ?? ''),
        name: inv.fanpageName ?? inv.name ?? '',
        inviter: inv.inviterName ?? inv.inviter ?? inv.invitedBy ?? '',
        avatarUrl: inv.fanpageAvatarUrl ?? inv.avatarUrl,
        role: typeof inv.role === 'string' ? inv.role.trim() : undefined,
      }))
    },
  })

  const {
    data: apiFanpages = [],
    isLoading: isLoadingFanpages,
    isError: isFanpagesError,
    refetch: refetchFanpages,
  } = useQuery<JoinedFanpage[]>({
    queryKey: ['staff-my-fanpages', user?.id],
    queryFn: async () => {
      let res: any
      try {
        res = await apiClient.get('/fanpages/my-fanpages')
      } catch (primaryErr: any) {
        const status = primaryErr?.response?.status
        if (status === 404 || status === 405) {
          res = await apiClient.get('/fanpages/fanpage-admin/my-fanpages')
        } else {
          throw primaryErr
        }
      }
      const list = Array.isArray(res) ? res : res?.data || []
      return list.map((fp: any) => {
        const id = String(fp.fanpageId ?? fp.id ?? '')
        const name = fp.fanpageName ?? fp.name ?? ''
        const orgName = fp.fanpageOrgName ?? fp.orgName ?? fp.parentOrg ?? ''
        const avatarUrl = fp.fanpageAvatarUrl ?? fp.avatarUrl ?? ''
        const role = fp.role ?? fp.memberRole ?? (fp.isAdmin === false ? 'MEMBER' : 'ADMIN')

        return {
          id,
          name,
          orgName,
          role,
          avatarUrl,
        }
      })
    },
  })

  const fanpagesList = apiFanpages

  const filteredFanpages = fanpagesList.filter((fanpage) =>
    matchesPageSearch(search, fanpage.name, fanpage.orgName)
  )

  const respondMutation = useMutation({
    mutationKey: invitationResponseKey,
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      apiClient.post(`/fanpage-member-invitations/${id}/${accept ? 'accept' : 'decline'}`),
    onMutate: ({ id }) => {
      setResponseErrors((previous) => ({ ...previous, [id]: undefined }))
    },
    onSuccess: (_, { id, accept }) => {
      queryClient.setQueryData<FanpageInvitation[]>(['staff-fanpage-invitations'], (old = []) =>
        old.map((inv) =>
          String(inv.id) === id ? { ...inv, status: accept ? 'ACCEPTED' : 'REJECTED' } : inv
        )
      )
      queryClient.invalidateQueries({ queryKey: ['my-fanpage-member-invitations'] })
      if (accept) {
        queryClient.invalidateQueries({ queryKey: ['staff-my-fanpages'] })
        queryClient.invalidateQueries({ queryKey: ['user-fanpages'] })
      }
      notify.success(accept ? 'Đã chấp nhận lời mời' : 'Đã từ chối lời mời')
    },
    onError: (error, { id }) => {
      setResponseErrors((previous) => ({
        ...previous,
        [id]: resolveApiErrorMessage(error, 'Không thể phản hồi lời mời. Vui lòng thử lại.'),
      }))
    },
  })

  const pendingResponses = useMutationState({
    filters: { mutationKey: invitationResponseKey, status: 'pending' },
    select: ({ state }) => state.variables as { id: string; accept: boolean } | undefined,
  })

  const handleRespondInvitation = (id: string, accept: boolean) => {
    respondMutation.mutate({ id, accept })
  }

  const visibleInvitations = invitations.filter((inv) => inv.status === 'PENDING')
  const pendingInvitationCount = visibleInvitations.length

  return (
    <div className="flex min-h-dvh flex-col bg-muted/40 dark:bg-background">
      <header className="sticky top-0 z-50 w-full border-b border-border bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto flex h-16 w-full max-w-[1040px] items-center justify-between gap-1 px-4 sm:gap-3 sm:px-6">
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            {isStudentUser(user) && <StudentNavigationDrawer user={user} onLogout={handleLogout} />}
            <Link
              to={getAccountHomePath(user)}
              aria-label={isStudentUser(user) ? 'Trang chủ CTU Event' : 'Fanpage của bạn'}
              className={headerBrandClassName}
            >
              <img
                src={logoImg}
                alt="CTU Event - HTQL Sự Kiện"
                className="h-8 w-auto object-contain sm:h-10"
              />
            </Link>
          </div>
          <div className="flex min-w-0 items-center gap-1 sm:gap-3">
            {user && <FanpageHubAccountMenu user={user} onLogout={handleLogout} />}
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col gap-6 px-4 py-6 text-left sm:gap-8 sm:px-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-k2d text-2xl font-bold tracking-tight text-foreground">
            Fanpage của bạn
          </h1>
          <Link
            to="/register/fanpage"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Đăng ký fanpage
          </Link>
        </div>

        {/* LỜI MỜI THAM GIA (Chỉ hiển thị khi có lời mời đang chờ - PENDING) */}
        {isInvitationsError && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 flex items-center justify-between gap-3 text-sm text-destructive"
          >
            <span>Không tải được danh sách lời mời tham gia fanpage.</span>
            <Button
              type="button"
              variant="outline"
              onClick={() => void refetchInvitations()}
              className="h-9 px-3 text-sm bg-background text-foreground"
            >
              Thử lại
            </Button>
          </div>
        )}

        {visibleInvitations.length > 0 && (
          <section aria-labelledby="fanpage-invitations" className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-amber-100 p-1.5 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                <Mail aria-hidden="true" className="h-4 w-4" />
              </span>
              <h2 id="fanpage-invitations" className="text-base font-semibold">
                Lời mời đang chờ{' '}
                <span className="font-normal text-muted-foreground">
                  ({pendingInvitationCount})
                </span>
              </h2>
            </div>
            <div className="flex flex-col gap-2">
              {visibleInvitations.map((inv) => {
                const pendingResponse = pendingResponses.find((response) => response?.id === inv.id)
                const responseError = responseErrors[inv.id]
                const roleLabel = inv.role ? getFanpageRoleBadge(inv.role).label : null

                return (
                  <article
                    key={inv.id}
                    aria-labelledby={`invitation-title-${inv.id}`}
                    className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        {inv.avatarUrl ? (
                          <img
                            src={inv.avatarUrl}
                            alt=""
                            className="h-10 w-10 shrink-0 rounded-full border border-border object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <FanpageIcon className="h-5 w-5" aria-hidden="true" />
                          </div>
                        )}
                        <div className="flex min-w-0 flex-col gap-1">
                          <h3
                            id={`invitation-title-${inv.id}`}
                            title={inv.name}
                            className="line-clamp-2 break-words text-sm font-semibold sm:text-base"
                          >
                            {inv.name}
                          </h3>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground sm:text-sm">
                            <p>
                              {inv.inviter ? (
                                <>
                                  Người mời:{' '}
                                  <span className="font-medium text-foreground">{inv.inviter}</span>
                                </>
                              ) : (
                                'Không rõ người mời'
                              )}
                            </p>
                            {roleLabel && (
                              <p>
                                Vai trò được mời:{' '}
                                <span className="font-medium text-foreground">{roleLabel}</span>
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div
                        aria-busy={Boolean(pendingResponse)}
                        className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0"
                      >
                        <Button
                          type="button"
                          disabled={Boolean(pendingResponse)}
                          onClick={() => handleRespondInvitation(inv.id, true)}
                          className="h-11 bg-primary px-3 text-sm text-primary-foreground hover:bg-primary/90"
                        >
                          {pendingResponse?.accept ? 'Đang chấp nhận…' : 'Chấp nhận'}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={Boolean(pendingResponse)}
                          onClick={() => handleRespondInvitation(inv.id, false)}
                          className="h-11 px-3 text-sm"
                        >
                          {pendingResponse?.accept === false ? 'Đang từ chối…' : 'Từ chối'}
                        </Button>
                      </div>
                    </div>
                    {responseError && (
                      <p role="alert" className="text-xs text-destructive sm:pl-[3.25rem]">
                        {responseError}
                      </p>
                    )}
                  </article>
                )
              })}
            </div>
          </section>
        )}

        {/* DANH SÁCH FANPAGE ĐANG QUẢN TRỊ (Dạng danh sách hàng ngang thanh lịch) */}
        <section aria-labelledby="joined-fanpages" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="joined-fanpages" className="text-base font-semibold">
              Đã tham gia{' '}
              {!isLoadingFanpages && !isFanpagesError && (
                <span className="font-normal text-muted-foreground">({fanpagesList.length})</span>
              )}
            </h2>
            {!isFanpagesError && (fanpagesList.length >= 5 || search) && (
              <div className="relative w-full sm:max-w-xs">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  aria-label="Tìm fanpage theo tên hoặc đơn vị"
                  placeholder="Tìm fanpage theo tên hoặc đơn vị"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="h-10 pl-9 text-base sm:text-sm"
                />
              </div>
            )}
          </div>
          {isLoadingFanpages ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              Đang tải danh sách fanpage...
            </div>
          ) : isFanpagesError ? (
            <div
              role="alert"
              className="p-6 sm:p-10 rounded-2xl border border-destructive/25 bg-destructive/5 text-center flex flex-col items-center justify-center gap-3"
            >
              <h3 className="font-k2d font-bold text-base sm:text-lg text-destructive">
                Không tải được danh sách fanpage
              </h3>
              <p className="text-sm text-muted-foreground max-w-md">
                Vui lòng thử lại để tải danh sách.
              </p>
              <Button
                type="button"
                onClick={() => void refetchFanpages()}
                className="mt-1 h-9 px-4 text-sm font-semibold"
              >
                Thử lại
              </Button>
            </div>
          ) : fanpagesList.length === 0 ? (
            <p className="rounded-xl bg-muted/40 p-6 text-center text-sm text-muted-foreground">
              Bạn chưa tham gia Fanpage nào.
            </p>
          ) : filteredFanpages.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/40 p-4">
              <p role="status" className="text-sm text-muted-foreground">
                Không tìm thấy fanpage phù hợp.
              </p>
              <Button
                variant="ghost"
                type="button"
                onClick={() => setSearch('')}
                className="h-11 px-3 text-sm"
              >
                Xóa tìm kiếm
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {filteredFanpages.map((fp) => {
                const roleBadge = getFanpageRoleBadge(fp.role)
                const roleId = `fanpage-role-${fp.id}`

                return (
                  <Link
                    key={fp.id}
                    to={{
                      pathname:
                        roleBadge.label === 'Quản trị viên'
                          ? '/fanpage/admin'
                          : '/fanpage/workspace',
                      search: `?fanpageId=${encodeURIComponent(String(fp.id))}`,
                    }}
                    state={{ fanpageId: fp.id }}
                    aria-label={`Vào làm việc ${fp.name}`}
                    aria-describedby={roleId}
                    className="fanpage-choice-card group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl border border-border bg-background p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 sm:gap-x-4"
                  >
                    <div className="col-start-1 row-start-1 row-span-2">
                      {fp.avatarUrl ? (
                        <img
                          src={fp.avatarUrl}
                          alt=""
                          className="h-10 w-10 shrink-0 rounded-full border border-border object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <FanpageIcon className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div className="col-start-2 row-start-1 flex min-w-0 flex-col gap-1">
                      <p
                        title={fp.name}
                        className="line-clamp-2 break-words text-sm font-semibold text-foreground group-hover:text-primary sm:text-base"
                      >
                        {fp.name}
                      </p>
                      {fp.orgName &&
                        normalizeFanpageLabel(fp.orgName) !== normalizeFanpageLabel(fp.name) && (
                          <p className="break-words text-xs text-muted-foreground sm:text-sm">
                            {fp.orgName}
                          </p>
                        )}
                    </div>
                    <span
                      id={roleId}
                      data-testid={`role-badge-${fp.id}`}
                      className={`col-start-2 row-start-2 max-w-full justify-self-start break-words rounded-md px-2 py-1 text-xs font-medium leading-4 ${roleBadge.className}`}
                    >
                      {roleBadge.label}
                    </span>
                    <span className="col-start-3 row-start-1 row-span-2 flex shrink-0 items-center gap-2 text-sm font-medium text-primary">
                      <span className="hidden sm:inline">Vào làm việc</span>
                      <ArrowRight className="fanpage-choice-arrow h-4 w-4" aria-hidden="true" />
                    </span>
                  </Link>
                )
              })}
            </div>
          )}
        </section>
      </main>

      {/* CTU Portal Footer */}
      <footer className="flex flex-col gap-2 px-4 pb-6 pt-4 text-center text-xs leading-relaxed text-muted-foreground">
        <p className="font-medium">Đại học Cần Thơ (CTU) • Hệ thống quản lý sự kiện</p>
        <p>
          Hỗ trợ:{' '}
          <a href="tel:02923832663" className="hover:text-primary hover:underline">
            (0292) 3832 663
          </a>
          {' · '}
          <a href="mailto:social-admin@ctu.edu.vn" className="hover:text-primary hover:underline">
            social-admin@ctu.edu.vn
          </a>
        </p>
      </footer>
    </div>
  )
}
