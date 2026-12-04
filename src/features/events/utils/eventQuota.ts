export interface EventQuotaSource {
  capacity?: number
  registeredCount?: number
  registeredMaleCount?: number
  registeredFemaleCount?: number
  quotaText?: string
  genderConstraint?: boolean
  maleQuantity?: number | ''
  femaleQuantity?: number | ''
}

export interface GenderQuotaCounts {
  male: number | null
  female: number | null
  registeredMale: number | null
  registeredFemale: number | null
}

export function isGenderQuotaFull(source: EventQuotaSource, gender?: string): boolean {
  const quota = getGenderQuota(source)
  if (!quota) return false
  if (gender === 'MALE') return quota.male !== null && quota.registeredMale !== null && quota.registeredMale >= quota.male
  if (gender === 'FEMALE') return quota.female !== null && quota.registeredFemale !== null && quota.registeredFemale >= quota.female
  return false
}

export function getGenderQuota(source: EventQuotaSource): GenderQuotaCounts | null {
  if (!source.genderConstraint) return null
  const hasMale =
    source.maleQuantity !== undefined &&
    source.maleQuantity !== null &&
    source.maleQuantity !== '' &&
    Number.isFinite(Number(source.maleQuantity)) &&
    Number(source.maleQuantity) >= 0
  const hasFemale =
    source.femaleQuantity !== undefined &&
    source.femaleQuantity !== null &&
    source.femaleQuantity !== '' &&
    Number.isFinite(Number(source.femaleQuantity)) &&
    Number(source.femaleQuantity) >= 0
  if (!hasMale && !hasFemale) return null
  const male = hasMale ? Number(source.maleQuantity) : null
  const female = hasFemale ? Number(source.femaleQuantity) : null
  if (male === 0 && female === 0) return null
  const registeredMale =
    source.registeredMaleCount != null && Number.isFinite(Number(source.registeredMaleCount))
      ? Number(source.registeredMaleCount)
      : null
  const registeredFemale =
    source.registeredFemaleCount != null && Number.isFinite(Number(source.registeredFemaleCount))
      ? Number(source.registeredFemaleCount)
      : null
  return {
    male,
    female,
    registeredMale,
    registeredFemale,
  }
}

export function formatGenderQuota(source: EventQuotaSource): string | null {
  const quota = getGenderQuota(source)
  if (!quota) return null
  const parts: string[] = []
  if (quota.male !== null) {
    parts.push(`${quota.registeredMale !== null ? `${quota.registeredMale}/` : ''}${quota.male} nam`)
  }
  if (quota.female !== null) {
    parts.push(
      `${quota.registeredFemale !== null ? `${quota.registeredFemale}/` : ''}${quota.female} nữ`
    )
  }
  return parts.join(', ')
}

export function formatEventQuotaBase(
  source: EventQuotaSource,
  options?: { compact?: boolean; emptyLabel?: string; showRegistered?: boolean }
): string {
  const capacity = Number(source.capacity) || 0
  const registered = Number(source.registeredCount) || 0
  const showRegistered = options?.showRegistered ?? true
  const emptyLabel = options?.emptyLabel ?? 'Không giới hạn'

  if (capacity > 0) {
    return options?.compact
      ? showRegistered
        ? `${registered}/${capacity}`
        : `${capacity}`
      : showRegistered
        ? `${registered}/${capacity} sinh viên`
        : `${capacity} sinh viên`
  }
  if (showRegistered && registered > 0) {
    return options?.compact ? `${registered}` : `${registered} sinh viên`
  }
  return source.quotaText || emptyLabel
}

export function formatEventQuota(
  source: EventQuotaSource,
  options?: { compact?: boolean; emptyLabel?: string; showRegistered?: boolean }
): string {
  const base = formatEventQuotaBase(source, options)
  const genderQuota = formatGenderQuota(source)
  if (!genderQuota || base.includes(genderQuota)) return base
  return `${base} (${genderQuota})`
}
