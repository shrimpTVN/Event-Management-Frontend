import { Camera, Check, CheckCircle2, Clock, LogOut, UserX, X } from 'lucide-react'
import { cn } from '@/shared/utils/cn'
import { hasAttendanceProof } from '../hooks/useAttendanceDraft'
import type { EventRegistrationItem } from '../types/fanpageAdmin.types'

const tones = {
  neutral: 'bg-muted text-muted-foreground',
  info: 'bg-brand-subtle text-brand-subtle-foreground',
  success: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  warning: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  danger: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300',
}

const checkIn = { label: 'Đã check-in', icon: Check, tone: 'info' } as const
const proofPending = { label: 'Chờ duyệt ảnh', icon: Camera, tone: 'warning' } as const
const pending = { label: 'Chờ điểm danh', icon: Clock, tone: 'neutral' } as const
const absent = { label: 'Vắng mặt', icon: UserX, tone: 'danger' } as const
const badges = {
  REGISTERED: pending,
  APPROVED: pending,
  PENDING: pending,
  CHECKED_IN: checkIn,
  SELF_CHECKED_IN: checkIn,
  ENTRY_CHECKED: checkIn,
  SPENDING_CONFIRM: proofPending,
  COMPLETED: { label: 'Đã check-out', icon: LogOut, tone: 'info' },
  CONFIRMED: { label: 'Đã xác nhận', icon: Check, tone: 'success' },
  RECORDED: { label: 'Đã ghi nhận', icon: CheckCircle2, tone: 'success' },
  ABSENT: absent,
  ABSENTED: absent,
  CANCELLED: { label: 'Đã hủy', icon: X, tone: 'neutral' },
} as const satisfies Record<
  EventRegistrationItem['status'],
  { label: string; icon: typeof Check; tone: keyof typeof tones }
>

export function AttendanceStatusBadge({
  item,
  isStudentProof,
}: {
  item: EventRegistrationItem
  isStudentProof: boolean
}) {
  const savedBadge = badges[item.status]
  if (!savedBadge) return null

  const {
    icon: Icon,
    label,
    tone,
  } = savedBadge === pending && isStudentProof && hasAttendanceProof(item)
    ? proofPending
    : savedBadge

  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-medium leading-none',
        tones[tone]
      )}
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      {label}
    </span>
  )
}
