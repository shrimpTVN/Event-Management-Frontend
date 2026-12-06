import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { Building2 as FanpageIcon, ChevronDown, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { User } from '@/features/auth/types/auth.types'
import { AccountNavigationPopup } from './AccountNavigationPopup'
import { useScrollActivity } from '@/shared/hooks/useScrollActivity'
import { optimizeAvatarUrl } from '@/shared/utils/avatarUrl'
import './studentMobileMenu.css'

export interface MobileAccountMenuProps {
  user: User
  onCloseMenu: () => void
  currentFanpageId?: string
  currentFanpageRole?: string
  currentFanpageName?: string
  currentFanpageAvatarUrl?: string
  availableFanpages?: any[]
  onSelectFanpage?: (fanpage: any) => void
  onProfileClick?: () => void
}

export function MobileAccountMenu({
  user,
  onCloseMenu,
  currentFanpageId,
  currentFanpageRole,
  currentFanpageName,
  currentFanpageAvatarUrl,
  availableFanpages,
  onSelectFanpage,
  onProfileClick,
}: MobileAccountMenuProps) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const onScroll = useScrollActivity()
  const inFanpageContext = Boolean(currentFanpageId || currentFanpageName)

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <div className="flex shrink-0 items-center gap-2 rounded-xl border border-border bg-card p-2">
        <Button
          variant="ghost"
          aria-label={`Xem hồ sơ ${user.name}`}
          className="h-auto min-h-14 min-w-0 flex-1 justify-start gap-3 whitespace-normal p-2 text-left"
          onClick={() => {
            onCloseMenu()
            if (onProfileClick) {
              onProfileClick()
            } else {
              navigate('/profile')
            }
          }}
        >
          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
              {user.avatarUrl ? (
                <img
                  src={optimizeAvatarUrl(user.avatarUrl, 160)}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                user.name?.charAt(0).toUpperCase()
              )}
            </span>
            {inFanpageContext &&
              (currentFanpageAvatarUrl ? (
                <img
                  src={optimizeAvatarUrl(currentFanpageAvatarUrl, 80)}
                  alt=""
                  className="absolute -bottom-0.5 -right-0.5 h-[18px] w-[18px] rounded-full object-cover border-2 border-card shadow-xs"
                />
              ) : (
                <span className="absolute -bottom-0.5 -right-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-slate-700 text-white border-2 border-card shadow-xs">
                  <FanpageIcon className="h-2.5 w-2.5" aria-hidden="true" />
                </span>
              ))}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block break-words text-sm font-semibold">{user.name}</span>
            {currentFanpageName && (
              <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
                {currentFanpageName}
              </span>
            )}
          </span>
        </Button>
        <Dialog.Trigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 shrink-0 rounded-lg bg-muted/80 text-foreground hover:bg-muted"
            aria-label="Chuyển tài khoản hoặc fanpage"
          >
            <ChevronDown className="h-5 w-5" />
          </Button>
        </Dialog.Trigger>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/50 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content className="student-mobile-account-sheet fixed inset-x-0 bottom-0 z-[81] flex max-h-[85dvh] flex-col gap-3 overflow-hidden rounded-t-xl border-t border-border bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-foreground shadow-xl data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-4">
          <span
            aria-hidden="true"
            className="mx-auto h-1 w-10 shrink-0 rounded-full bg-muted-foreground/40"
          />
          <div className="flex shrink-0 items-center justify-between gap-3">
            <Dialog.Title className="font-k2d text-lg font-semibold">
              Tài khoản và fanpage
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-11 w-11"
                aria-label="Đóng bảng chuyển tài khoản"
              >
                <X className="h-5 w-5" />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            Chọn tài khoản cá nhân hoặc một fanpage bạn đang quản lý.
          </Dialog.Description>
          <div
            className="mobile-menu-scrollbar min-h-0 overflow-y-auto overscroll-contain"
            onScroll={onScroll}
          >
            <AccountNavigationPopup
              isOpen
              embedded
              accountPicker
              user={user}
              currentFanpageId={currentFanpageId}
              currentFanpageRole={currentFanpageRole}
              currentFanpageName={currentFanpageName}
              currentFanpageAvatarUrl={currentFanpageAvatarUrl}
              availableFanpages={availableFanpages}
              onSelectFanpage={(fp) => {
                setOpen(false)
                onCloseMenu()
                onSelectFanpage?.(fp)
              }}
              onClose={() => setOpen(false)}
              onLogout={() => {}}
            />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
