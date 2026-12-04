export type EventStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'ONGOING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'CLOSED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'OPEN_REGISTRATION'
  | 'CLOSED_REGISTRATION'
  | 'IN_PROGRESS'
  | 'FINISHED'

export type EventCategory =
  | 'WORKSHOP'
  | 'CONFERENCE'
  | 'SEMINAR'
  | 'NETWORKING'
  | 'HACKATHON'
  | 'VOLUNTEER'
  | 'SPORTS'
  | 'ACADEMIC'
  | 'OTHER'

export interface EventPointReward {
  pointCategoryId: number
  pointCategoryName: string
  point: number
}

export interface EventLocation {
  type: 'ONLINE' | 'OFFLINE' | 'HYBRID'
  address?: string
  city?: string
  onlineMeetingUrl?: string
}

export interface EventSemester {
  id: number
  number: number
  academicYear: string
  startDate: string
  endDate: string
  status: string
}

export interface Event {
  allowSelfCheck?: boolean
  attendanceMethod?: 'MANUAL' | 'STUDENT_PROOF'
  attendanceSessionType?: 'START' | 'END' | 'CHECK_IN' | 'CHECK_OUT' | 'BOTH'
  id: string
  title: string
  description: string
  category: EventCategory
  status: EventStatus
  bannerUrl?: string
  startTime: string
  endTime: string
  location: EventLocation
  capacity: number
  registeredCount: number
  registeredMaleCount?: number
  registeredFemaleCount?: number
  isFull?: boolean
  registrationClosed?: boolean
  genderConstraint?: boolean
  maleQuantity?: number
  femaleQuantity?: number
  price: number
  organizerId: string
  organizerName: string
  organizerFullName?: string
  organizerAvatarUrl?: string
  fanpageFullName?: string
  pointsReward?: string
  criteriaName?: string
  fanpageName?: string
  eventPoints?: EventPointReward[]
  quotaText?: string
  isFollowed?: boolean
  isSaved?: boolean
  isRegistered?: boolean
  registrationStatus?: 'REGISTERED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | string
  timeAgo?: string
  tags?: string[]
  isModerationRequired: boolean
  dateOpen?: string
  dateClose?: string
  dateHappen?: string
  eventTypeId?: number
  eventTypeName?: string
  semesterId?: number
  semester?: EventSemester | null
  criteriaId?: number
  fanpageId?: number
  schoolId?: number
  schoolName?: string
  recommendationExplain?: string
  recommendationScore?: number
  fulfillsCriteria?: boolean
  isViewed?: boolean
  isRecommended?: boolean
  createdAt: string
  updatedAt: string
}

export interface ViewedEventsBatchPayload {
  batchId: string
  eventIds: number[]
}

export interface EventFilters {
  keyword?: string
  search?: string
  semesterId?: number
  fanpageId?: number
  eventTypeId?: number | string
  eventTypeIds?: (number | string)[] | string
  criteriaId?: number | string
  criteriaIds?: (number | string)[] | string
  childCriteriaIds?: (number | string)[]
  pointCategoryId?: number | string
  pointCategoryIds?: (number | string)[] | string
  childCategoryIds?: (number | string)[]
  dateHappenFrom?: string
  dateHappenTo?: string
  category?: EventCategory
  status?: EventStatus
  statuses?: EventStatus[]
  page?: number
  size?: number
  limit?: number
  sortBy?: string
  sortDir?: 'asc' | 'desc'
  signal?: AbortSignal
}

export interface PageResponse<T> {
  content: T[]
  totalElements: number
  totalPages: number
  size: number
  number: number
  numberOfElements?: number
  first?: boolean
  last?: boolean
  empty?: boolean
}

export interface EventResponseDto {
  allowSelfCheck?: boolean
  attendanceMethod?: 'MANUAL' | 'STUDENT_PROOF'
  attendanceSessionType?: 'START' | 'END' | 'CHECK_IN' | 'CHECK_OUT' | 'BOTH'
  id: number | string
  name?: string
  title?: string
  description: string
  location: string | EventLocation
  dateOpen?: string
  dateClose?: string
  dateHappen?: string
  startTime?: string
  endTime?: string
  capacity: number
  maleQuantity?: number
  femaleQuantity?: number
  registeredCount?: number
  price?: number
  bannerUrl?: string
  status: EventStatus
  eventTypeName?: string
  category?: string
  criteriaName?: string
  fanpageName?: string
  fanpageId?: number
  organizerId?: string
  organizerName?: string
  organizerAvatarUrl?: string
  isActive?: boolean
  isModerationRequired?: boolean
  semester?: EventSemester | null
  eventPoints?: EventPointReward[]
  pointsReward?: string
  quotaText?: string
  timeAgo?: string
  isFollowed?: boolean
  isSaved?: boolean
  tags?: string[]
  createdAt?: string
  updatedAt?: string
}

export interface EventCreateRequestDto {
  allowSelfCheck?: boolean
  attendanceMethod?: 'MANUAL' | 'STUDENT_PROOF'
  attendanceSessionType?: 'START' | 'END' | 'BOTH'
  name: string
  description: string
  location: string
  dateOpen: string
  dateClose: string
  dateHappen: string
  capacity: number
  maleQuantity?: number
  femaleQuantity?: number
  bannerUrl: string
  eventTypeId: number
  criteriaId: number
  fanpageId: number
  semesterId: number
  eventPoints?: { pointCategoryId: number; point: number }[]
}

export interface EventUpdateRequestDto extends Partial<EventCreateRequestDto> {
  id?: number | string
  status?: EventStatus
}
