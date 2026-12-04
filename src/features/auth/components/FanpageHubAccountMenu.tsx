import * as Dialog from '@radix-ui/react-dialog'
import { LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { User } from '../types/auth.types'
import { headerAccountClassName } from '@/shared/components/layout/headerStyles'

export function FanpageHubAccountMenu({
  user,
  onLogout,
}: {
  user: User
  onLogout: () => Promise<void>
}) {
  return (
    <Dialog.Root modal={false}>
      <div className="relative shrink-0">
        <Dialog.Trigger asChild>
          <Button
            variant="ghost"
            aria-label="Mở tài khoản"
            className={`${headerAccountClassName} w-auto max-w-[38vw] gap-2 rounded-lg px-1 sm:max-w-[280px] sm:px-2`}
          >
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt=""
                className="h-9 w-9 shrink-0 rounded-full border-2 border-primary/30 object-cover"
              />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground shadow-sm">
                {(user.name || user.email || 'U').charAt(0).toUpperCase()}
              </span>
            )}
            <span
              className="min-w-0 truncate text-sm font-semibold"
              title={user.name || user.email}
            >
              {user.name || user.email}
            </span>
          </Button>
        </Dialog.Trigger>
        <Dialog.Content className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-background p-2 shadow-lg focus:outline-none">
          <div className="flex flex-col gap-1 px-3 py-3">
            <Dialog.Title className="break-words text-sm font-semibold text-foreground">
              {user.name || 'Tài khoản'}
            </Dialog.Title>
            <Dialog.Description className="break-all text-xs text-muted-foreground">
              {user.email}
            </Dialog.Description>
          </div>
          <Dialog.Close asChild>
            <Button
              variant="ghost"
              onClick={() => void onLogout()}
              className="h-11 w-full justify-start gap-2 text-sm text-muted-foreground hover:text-destructive"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Đăng xuất
            </Button>
          </Dialog.Close>
        </Dialog.Content>
      </div>
    </Dialog.Root>
  )
}
