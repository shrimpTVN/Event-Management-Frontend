export interface StudentProfileIdentity {
  studentId?: string | null
  kNumber?: number | string | null
  majorId?: number | string | null
  schoolId?: number | string | null
}

export function readStudentProfile(data: any): StudentProfileIdentity | null {
  if (!data || typeof data !== 'object') return null
  if ('studentProfile' in data) return data.studentProfile ?? null
  return data.studentId != null || data.majorId != null || data.kNumber != null ? data : null
}

export function isStudentProfileComplete(profile: StudentProfileIdentity | null): boolean {
  return Boolean(
    profile?.studentId?.trim() &&
    Number.isInteger(Number(profile.kNumber)) &&
    Number(profile.kNumber) > 0 &&
    Number(profile.kNumber) <= 100 &&
    Number.isSafeInteger(Number(profile.majorId)) &&
    Number(profile.majorId) > 0
  )
}
