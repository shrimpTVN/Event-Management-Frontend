import React from 'react'
import type { RegisteredEventItem } from '../types/history.types'
import { canCancelRegistration } from '@/shared/utils/registrationEligibility'
import { useTimeBoundary } from '@/shared/hooks/useTimeBoundary'
import { CancelRegistrationConfirmModal } from '@/shared/components/EventRegistrationModals'

interface CancelConfirmModalProps {
  isOpen: boolean
  onClose: () => void
  event: RegisteredEventItem | null
  onConfirm: (event: RegisteredEventItem) => void
  isLoading?: boolean
  errorMessage?: string
}

export const CancelConfirmModal: React.FC<CancelConfirmModalProps> = ({
  isOpen,
  onClose,
  event,
  onConfirm,
  isLoading = false,
  errorMessage,
}) => {
  const now = useTimeBoundary(event?.dateClose)
  const isEligible = Boolean(isOpen && event && canCancelRegistration(event, now))

  return (
    <CancelRegistrationConfirmModal
      isOpen={isEligible}
      onClose={onClose}
      onConfirm={() => {
        if (event && canCancelRegistration(event)) {
          onConfirm(event)
        }
      }}
      eventTitle={event?.title || event?.eventName || 'Sự kiện'}
      isLoading={isLoading}
      errorMessage={errorMessage}
    />
  )
}
