import { Mars, Venus } from 'lucide-react'
import { cn } from '@/shared/utils/cn'
import { formatGenderQuota, getGenderQuota, type EventQuotaSource } from '../utils/eventQuota'

interface GenderQuotaProps {
  source: EventQuotaSource
  variant?: 'default' | 'onDark'
  className?: string
}

export function GenderQuota({ source, variant = 'default', className }: GenderQuotaProps) {
  const quota = getGenderQuota(source)
  if (!quota) return null
  const label = formatGenderQuota(source) ?? ''
  const maleColor = variant === 'onDark' ? 'text-sky-300' : 'text-sky-600 dark:text-sky-400'
  const femaleColor = variant === 'onDark' ? 'text-pink-300' : 'text-pink-600 dark:text-pink-400'

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex shrink-0 items-center gap-2 whitespace-nowrap tabular-nums',
        className
      )}
    >
      {quota.male !== null && (
        <span className="inline-flex items-center gap-0.5">
          <Mars aria-hidden="true" className={cn('h-3.5 w-3.5 shrink-0 stroke-[2.4]', maleColor)} />
          {quota.registeredMale !== null ? `${quota.registeredMale}/${quota.male}` : quota.male}
        </span>
      )}
      {quota.female !== null && (
        <span className="inline-flex items-center gap-0.5">
          <Venus
            aria-hidden="true"
            className={cn('h-3.5 w-3.5 shrink-0 stroke-[2.4]', femaleColor)}
          />
          {quota.registeredFemale !== null
            ? `${quota.registeredFemale}/${quota.female}`
            : quota.female}
        </span>
      )}
    </span>
  )
}
