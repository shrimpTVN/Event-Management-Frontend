import React from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Loader2, X } from 'lucide-react'
import successIcon from '@/assets/registration-status/success.png'
import errorIcon from '@/assets/registration-status/error.png'
import warningIcon from '@/assets/registration-status/warning.png'
import studentIcon from '@/assets/registration-status/student.png'
import { Button } from '@/components/ui/button'

function RegistrationStatusIcon({
  variant,
}: {
  variant: 'success' | 'error' | 'cancel' | 'profile'
}) {
  const icons = {
    success: successIcon,
    error: errorIcon,
    cancel: warningIcon,
    profile: studentIcon,
  }
  const icon = icons[variant]
  return (
    <img
      src={icon}
      alt=""
      aria-hidden="true"
      width={72}
      height={72}
      className="mx-auto h-[72px] w-[72px] shrink-0 object-contain"
    />
  )
}

export interface RegistrationResultModalProps {
  isOpen: boolean
  onClose: () => void
  variant: 'success' | 'error' | 'profile'
  title: string
  description: React.ReactNode
  primaryActionLabel?: string
  onPrimaryAction?: () => void
  primaryActionIcon?: React.ReactNode
  secondaryActionLabel?: string
  onSecondaryAction?: () => void
  secondaryActionIcon?: React.ReactNode
}

export const RegistrationResultModal: React.FC<RegistrationResultModalProps> = ({
  isOpen,
  onClose,
  variant,
  title,
  description,
  primaryActionLabel,
  onPrimaryAction,
  primaryActionIcon,
  secondaryActionLabel,
  onSecondaryAction,
  secondaryActionIcon,
}) => {
  const resolvedPrimaryLabel = primaryActionLabel ?? (variant === 'success' ? 'Đóng' : 'Đã hiểu')

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[99998] bg-black/50 backdrop-blur-xs"
          onClick={(e) => e.stopPropagation()}
        />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-[99999] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-border bg-white dark:bg-card text-foreground shadow-xl focus:outline-none"
          onClick={(e) => e.stopPropagation()}
        >
          <Dialog.Close asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Đóng"
              className="absolute right-3 top-3 h-8 w-8 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Dialog.Close>

          <div className="flex flex-col gap-7 px-6 pb-6 pt-10 text-center">
            <RegistrationStatusIcon variant={variant} />

            <div className="flex flex-col gap-2">
              <Dialog.Title className="font-heading text-lg font-bold text-foreground">
                {title}
              </Dialog.Title>
              <Dialog.Description className="text-sm leading-relaxed text-muted-foreground text-pretty">
                {description}
              </Dialog.Description>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 px-6 pb-6 pt-2">
            {secondaryActionLabel && onSecondaryAction && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-1.5 rounded-xl px-4"
                onClick={onSecondaryAction}
              >
                {secondaryActionIcon}
                <span>{secondaryActionLabel}</span>
              </Button>
            )}
            <Button
              type="button"
              variant="default"
              size="sm"
              className="h-9 gap-1.5 rounded-xl px-4"
              onClick={onPrimaryAction ?? onClose}
            >
              {primaryActionIcon}
              <span>{resolvedPrimaryLabel}</span>
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export interface CancelRegistrationConfirmModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  eventTitle?: string
  isLoading?: boolean
  errorMessage?: string
}

export const CancelRegistrationConfirmModal: React.FC<CancelRegistrationConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  eventTitle,
  isLoading = false,
  errorMessage,
}) => {
  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isLoading) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[99998] bg-black/50 backdrop-blur-xs"
          onClick={(e) => e.stopPropagation()}
        />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-[99999] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-border bg-white dark:bg-card text-foreground shadow-xl focus:outline-none"
          onClick={(e) => e.stopPropagation()}
        >
          <Dialog.Close asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Đóng"
              disabled={isLoading}
              className="absolute right-3 top-3 h-8 w-8 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Dialog.Close>

          <div className="flex flex-col gap-7 px-6 pb-6 pt-10 text-center">
            <RegistrationStatusIcon variant="cancel" />

            <div className="flex flex-col gap-2">
              <Dialog.Title className="font-heading text-lg font-bold text-foreground">
                Hủy đăng ký sự kiện?
              </Dialog.Title>
              <Dialog.Description className="text-sm leading-relaxed text-muted-foreground text-pretty">
                Bạn có chắc chắn muốn hủy đăng ký tham gia sự kiện{' '}
                {eventTitle ? (
                  <span className="font-semibold text-foreground">"{eventTitle}"</span>
                ) : (
                  'này'
                )}
                ?
              </Dialog.Description>
            </div>
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="mx-6 mb-4 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive"
            >
              {errorMessage}
            </p>
          )}
          <div className="flex items-center justify-end gap-2.5 px-6 pb-6 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 rounded-xl px-4"
              onClick={onClose}
              disabled={isLoading}
            >
              Quay lại
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="h-9 gap-1.5 rounded-xl bg-rose-600 px-4 text-white hover:bg-rose-700"
              onClick={onConfirm}
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Đang hủy...</span>
                </>
              ) : (
                <>
                  <span>Xác nhận hủy</span>
                </>
              )}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
