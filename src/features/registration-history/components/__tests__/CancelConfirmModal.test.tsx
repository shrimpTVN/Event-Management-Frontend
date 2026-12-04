import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { CancelConfirmModal } from '../CancelConfirmModal'
import type { RegisteredEventItem } from '../../types/history.types'

const baseEvent: RegisteredEventItem = {
  id: 'reg-1',
  eventId: 101,
  title: 'Hội thảo Trí tuệ Nhân tạo 2026',
  dateHappen: '20/12/2026',
  status: 'REGISTERED',
  canCancel: true,
}

describe('CancelConfirmModal', () => {
  it('renders synchronized cancel confirm dialog without raw warning emoji', () => {
    const onConfirm = vi.fn()
    const onClose = vi.fn()

    render(
      <CancelConfirmModal
        isOpen
        event={baseEvent}
        onConfirm={onConfirm}
        onClose={onClose}
      />
    )

    const dialog = screen.getByRole('dialog', { name: 'Hủy đăng ký sự kiện?' })
    expect(dialog).toHaveTextContent('Hội thảo Trí tuệ Nhân tạo 2026')
    expect(dialog.textContent).not.toContain('⚠️')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận hủy' }))
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith(baseEvent)

    fireEvent.click(within(dialog).getByRole('button', { name: 'Quay lại' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('disables buttons when isLoading is true', () => {
    render(
      <CancelConfirmModal
        isOpen
        event={baseEvent}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
        isLoading
      />
    )

    const dialog = screen.getByRole('dialog', { name: 'Hủy đăng ký sự kiện?' })
    expect(within(dialog).getByRole('button', { name: 'Quay lại' })).toBeDisabled()
    expect(within(dialog).getByRole('button', { name: 'Đang hủy...' })).toBeDisabled()
  })

  it('renders nothing when event is no longer cancellable', () => {
    render(
      <CancelConfirmModal
        isOpen
        event={{ ...baseEvent, status: 'COMPLETED', canCancel: false }}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
