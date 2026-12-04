import type { AdminEvent } from '../types/fanpageAdmin.types'
import { Tooltip } from '@/components/ui/tooltip'

type Counts = Pick<
  AdminEvent,
  | 'capacity'
  | 'registeredCount'
  | 'registeredMaleCount'
  | 'registeredFemaleCount'
  | 'genderConstraint'
  | 'maleQuantity'
  | 'femaleQuantity'
>

export function EventRegistrationTotals({ event }: { event: Counts }) {
  const number = (value?: number) =>
    value != null && Number.isFinite(value) ? value.toLocaleString('vi-VN') : '—'
  const gender = (count?: number, quota?: number) =>
    event.genderConstraint && quota != null ? `${number(count)}/${number(quota)}` : number(count)
  const missing = [
    !Number.isFinite(event.registeredMaleCount) && 'Nam',
    !Number.isFinite(event.registeredFemaleCount) && 'Nữ',
  ]
    .filter(Boolean)
    .join('/')
  return (
    <span role="group" aria-label="Số lượng đăng ký" className="flex flex-col gap-1 tabular-nums">
      <span className="inline-flex items-baseline gap-1">
        <strong
          className={`text-sm font-semibold ${event.capacity > 0 && event.registeredCount / event.capacity >= 0.9 ? 'text-destructive' : 'text-foreground'}`}
        >
          {number(event.registeredCount)}
        </strong>
        <span className="text-xs font-normal text-muted-foreground">
          {' '}
          / {number(event.capacity)}
        </span>
      </span>
      {event.genderConstraint && (
        <Tooltip
          content={
            missing ? `Chưa tải được số đăng ký ${missing}. Dấu — không phải số 0.` : undefined
          }
        >
          <span
            tabIndex={missing ? 0 : undefined}
            className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-normal text-muted-foreground xl:whitespace-nowrap"
          >
            <span>Nam {gender(event.registeredMaleCount, event.maleQuantity)}</span>
            <span aria-hidden="true">·</span>
            <span>Nữ {gender(event.registeredFemaleCount, event.femaleQuantity)}</span>
          </span>
        </Tooltip>
      )}
    </span>
  )
}
