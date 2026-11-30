import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Plus, Mail, Building2 as FanpageIcon, LogOut, Search } from 'lucide-react'
import { useQuery, useMutation, useMutationState, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/shared'
import { matchesPageSearch } from '@/shared/components/layout/MobileSubpageHeader'
import { resolveApiErrorMessage } from '@/shared/utils/apiError'
import { profileService } from '@/features/profile'
import { useNotificationStream } from '@/features/notifications/hooks/useNotifications'
import { authService } from '../services/authService'
import { useAuthStore } from '../store/authStore'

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

const invitationResponseKey = ['staff-fanpage-invitation-response']

export const StaffFanpageHub: React.FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, clearAuth } = useAuthStore()
  useNotificationStream()
  const [handledInvitationIds, setHandledInvitationIds] = useState<string[]>([])
  const [responseErrors, setResponseErrors] = useState<Partial<Record<string, string>>>({})
  const [search, setSearch] = useState('')

  // Fetch real profile from backend to ensure avatar is loaded
  const { data: staffProfile } = useQuery({
    queryKey: ['profile', 'me', user?.id, 'staff'],
    queryFn: () => profileService.getMyStaffProfile(),
    enabled: Boolean(user?.email && !user?.avatarUrl),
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
      setHandledInvitationIds((previous) => [...previous, id])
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

  const pendingInvitationCount = invitations.filter((inv) => inv.status === 'PENDING').length
  const visibleInvitations = invitations.filter(
    (inv) => inv.status === 'PENDING' || handledInvitationIds.includes(inv.id)
  )

  return (
    <div className="min-h-screen bg-[#F0F2F5] dark:bg-background py-8 px-4 sm:px-6 lg:px-8 flex flex-col justify-between">
      <div className="max-w-[1040px] mx-auto w-full flex flex-col gap-4">
        {/* Top bar with user info & quick logout */}
        {user && (
          <div className="flex items-center justify-between gap-3 px-1 text-sm text-[#6B7280] dark:text-muted-foreground">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name || 'Avatar'}
                  className="w-7 h-7 shrink-0 rounded-full object-cover border border-border"
                />
              ) : (
                <div className="w-7 h-7 shrink-0 rounded-full bg-[#1B4B8A] text-white flex items-center justify-center font-bold text-xs">
                  {(user.name || user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <span className="font-semibold text-foreground truncate">
                {user.name || user.email}
              </span>
              {user.email && (
                <span className="hidden sm:inline text-muted-foreground">({user.email})</span>
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              onClick={handleLogout}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 px-2.5 text-sm font-medium text-[#6B7280] dark:text-muted-foreground hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Đăng xuất</span>
            </Button>
          </div>
        )}

        {/* Main Content Card */}
        <div className="w-full bg-white dark:bg-card rounded-xl border border-[#E5E7EB] dark:border-border p-5 sm:p-8 shadow-sm flex flex-col gap-6 text-left">
          {/* Card Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4 sm:pb-5">
            <h1 className="font-k2d text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Fanpage của bạn
            </h1>
            <Link
              to="/register/fanpage"
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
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
                  Lời mời tham gia{pendingInvitationCount > 1 ? ` (${pendingInvitationCount})` : ''}
                </h2>
              </div>
              <div className="flex flex-col gap-2">
                {visibleInvitations.map((inv) => {
                  const pendingResponse = pendingResponses.find(
                    (response) => response?.id === inv.id
                  )
                  const responseError = responseErrors[inv.id]
                  const roleLabel = inv.role ? getFanpageRoleBadge(inv.role).label : null

                  return (
                    <article
                      key={inv.id}
                      aria-labelledby={`invitation-title-${inv.id}`}
                      className="flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-3.5"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-start gap-3">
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
                                    <span className="font-medium text-foreground">
                                      {inv.inviter}
                                    </span>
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

                        {inv.status === 'PENDING' ? (
                          <div
                            aria-busy={Boolean(pendingResponse)}
                            className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0"
                          >
                            <Button
                              type="button"
                              disabled={Boolean(pendingResponse)}
                              onClick={() => handleRespondInvitation(inv.id, true)}
                              className="h-9 bg-primary px-3 text-sm text-primary-foreground hover:bg-primary/90"
                            >
                              {pendingResponse?.accept ? 'Đang chấp nhận…' : 'Chấp nhận'}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              disabled={Boolean(pendingResponse)}
                              onClick={() => handleRespondInvitation(inv.id, false)}
                              className="h-9 px-3 text-sm"
                            >
                              {pendingResponse?.accept === false ? 'Đang từ chối…' : 'Từ chối'}
                            </Button>
                          </div>
                        ) : (
                          <p
                            role="status"
                            className={
                              inv.status === 'ACCEPTED'
                                ? 'shrink-0 text-sm font-medium text-emerald-700 dark:text-emerald-300'
                                : 'shrink-0 text-sm text-muted-foreground'
                            }
                          >
                            {inv.status === 'ACCEPTED' ? 'Đã tham gia' : 'Đã từ chối'}
                          </p>
                        )}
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
          <section aria-label="Fanpage đang quản lý" className="flex flex-col gap-4">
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
                Bạn chưa có fanpage để quản lý.
              </p>
            ) : filteredFanpages.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/40 p-4">
                <p role="status" className="text-sm text-muted-foreground">
                  Không tìm thấy fanpage phù hợp.
                </p>
                <Button variant="ghost" type="button" onClick={() => setSearch('')} className="h-9 px-3 text-sm">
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
                      aria-label={`Vào quản lý ${fp.name}`}
                      aria-describedby={roleId}
                      className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/40 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 md:grid-cols-[auto_minmax(0,1fr)_8rem_auto] md:gap-x-4 md:px-4"
                    >
                      <div className="col-start-1 row-start-1 row-span-2 md:row-span-1">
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
                        <p className="break-words text-sm font-semibold text-foreground group-hover:text-primary sm:text-base">
                          {fp.name}
                        </p>
                        {fp.orgName && (
                          <p className="break-words text-xs text-muted-foreground sm:text-sm">
                            {fp.orgName}
                          </p>
                        )}
                      </div>
                      <span
                        id={roleId}
                        data-testid={`role-badge-${fp.id}`}
                        className={`col-start-2 row-start-2 max-w-full justify-self-start break-words rounded-md px-2 py-1 text-xs font-medium leading-4 md:col-start-3 md:row-start-1 ${roleBadge.className}`}
                      >
                        {roleBadge.label}
                      </span>
                      <ArrowRight
                        className="col-start-3 row-start-1 row-span-2 h-4 w-4 text-muted-foreground group-hover:text-primary md:col-start-4 md:row-span-1"
                        aria-hidden="true"
                      />
                    </Link>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* CTU Portal Footer */}
      <footer className="mt-8 flex flex-col gap-2 text-center text-xs leading-relaxed text-muted-foreground">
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
