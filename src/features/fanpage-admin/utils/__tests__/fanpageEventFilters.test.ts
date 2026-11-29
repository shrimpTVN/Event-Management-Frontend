import { describe, expect, it } from 'vitest'
import type { EventFilterOptions } from '@/features/events'
import type { AdminEvent } from '../../types/fanpageAdmin.types'
import { adminEventState } from '../adminEventState'
import {
  buildActiveFanpageFilterChips,
  countActiveFanpageFilters,
  filterAdminEvents,
  normalizeAcademicYear,
  toLocalDay,
} from '../fanpageEventFilters'

const filterOptions: EventFilterOptions = {
  academicYears: [
    { id: 1, label: '2026 - 2027', note: '2026-2027' },
    { id: 2, label: '2025 - 2026', note: '2025-2026' },
  ],
  semesters: [
    { id: 10, number: 1, label: 'HK1 - NH 2026 - 2027', shortLabel: 'HK1', academicYear: '2026 - 2027' },
    { id: 11, number: 2, label: 'HK2 - NH 2026 - 2027', shortLabel: 'HK2', academicYear: '2026 - 2027' },
    { id: 20, number: 1, label: 'HK1 - NH 2025 - 2026', shortLabel: 'HK1', academicYear: '2025 - 2026' },
  ],
  eventTypes: [
    { id: 1, label: 'Workshop' },
    { id: 2, label: 'Hội thảo' },
    { id: 3, label: 'Cuộc thi' },
  ],
  fanpages: [],
  criterias: [
    { id: 100, label: 'Học tập tốt', scope: 'UNIVERSITY' },
    { id: 200, label: 'Tình nguyện tốt', scope: 'FACULTY' },
  ],
  pointCategories: [
    { id: 1, label: 'I. Ý thức học tập', level: 0 },
    { id: 101, label: 'I.a Tham gia học thuật', level: 1, parentCategoryId: 1 },
    { id: 102, label: 'I.b Chuyên cần', level: 1, parentCategoryId: 1 },
    { id: 5, label: 'V. Tham gia công tác', level: 0 },
    { id: 501, label: 'V.a Công tác xã hội', level: 1, parentCategoryId: 5 },
  ],
}

const baseEvent: AdminEvent = {
  id: '1',
  code: 'EVT-0001',
  name: 'Hội nghị chuyên đề',
  description: '',
  eventTypeId: 2,
  eventTypeName: 'Hội thảo',
  fanpageId: '1',
  organizerName: 'CLB Tin học',
  dateStart: '2026-11-30',
  dateEnd: '2026-11-30',
  startsAt: '2026-11-30T08:00:00+07:00',
  endsAt: '2026-11-30T11:00:00+07:00',
  timeStart: '08:00',
  timeEnd: '11:00',
  format: 'OFFLINE',
  location: 'Hội trường Rùa',
  capacity: 100,
  registeredCount: 40,
  checkedInCount: 0,
  status: 'PUBLISHED',
  bannerUrl: '',
  requiresApproval: false,
  allowSelfCheck: true,
  attendanceMethod: 'STUDENT_PROOF',
  autoEmail: true,
  isPublic: true,
  semesterId: 10,
  academicYear: '2026-2027',
  trainingPointCategoryId: 101,
  eventPoints: [{ pointCategoryId: 101, pointCategoryName: 'I.a', point: 3 }],
  sv5tCriteriaId: 100,
  sv5tCriteriaIds: [100],
  sv5tCriteriaName: 'Học tập tốt',
  hasCertificate: false,
  tags: [],
  createdAt: '2026-11-01',
}

const makeStates = (events: AdminEvent[]) =>
  new Map(events.map((e) => [e.id, adminEventState(e, e.registeredCount, Date.parse('2026-11-25T08:00:00+07:00'))]))

describe('fanpageEventFilters', () => {
  it('filters event types strictly by ID without falsely matching title keywords', () => {
    const events: AdminEvent[] = [
      { ...baseEvent, id: '1', name: 'Workshop Lập trình', eventTypeId: 1, eventTypeName: 'Workshop' },
      {
        ...baseEvent,
        id: '2',
        name: 'Hội thảo chia sẻ về Workshop thực chiến',
        eventTypeId: 2,
        eventTypeName: 'Hội thảo',
      },
    ]

    const result = filterAdminEvents(events, {
      filters: { eventTypeIds: ['1'] },
      options: filterOptions,
      eventStates: makeStates(events),
    })

    expect(result.map((e) => e.id)).toEqual(['1'])
  })

  it('normalizes academic year format and excludes events from other academic years strictly', () => {
    expect(normalizeAcademicYear('2026 - 2027')).toBe('2026-2027')

    const events: AdminEvent[] = [
      { ...baseEvent, id: '1', academicYear: '2026-2027', semesterId: 10 },
      { ...baseEvent, id: '2', academicYear: undefined, semesterId: 20 },
      { ...baseEvent, id: '3', academicYear: undefined, semesterId: undefined },
    ]

    const result = filterAdminEvents(events, {
      filters: { academicYear: '2026 - 2027' },
      options: filterOptions,
      eventStates: makeStates(events),
    })

    expect(result.map((e) => e.id)).toEqual(['1'])
  })

  it('matches local date boundaries properly even for UTC timestamps near midnight', () => {
    // 2026-11-29T18:00:00Z is 2026-11-30T01:00:00+07:00 (Nov 30 in Vietnam!)
    expect(toLocalDay('2026-11-29T18:00:00.000Z')).toBe('2026-11-30')

    const events: AdminEvent[] = [
      { ...baseEvent, id: '1', startsAt: '2026-11-29T18:00:00.000Z', dateStart: '2026-11-29' },
      { ...baseEvent, id: '2', startsAt: '2026-11-28T08:00:00+07:00', dateStart: '2026-11-28' },
    ]

    const result = filterAdminEvents(events, {
      filters: { dateHappenFrom: '2026-11-30', dateHappenTo: '2026-11-30' },
      options: filterOptions,
      eventStates: makeStates(events),
    })

    expect(result.map((e) => e.id)).toEqual(['1'])
  })

  it('filters ĐRL points across parent->child categories using AdminEvent fields and SV5T criteria', () => {
    const events: AdminEvent[] = [
      {
        ...baseEvent,
        id: '1',
        trainingPointCategoryId: 101,
        eventPoints: [{ pointCategoryId: 101, pointCategoryName: 'I.a', point: 3 }],
        sv5tCriteriaId: 100,
        sv5tCriteriaIds: [100],
      },
      {
        ...baseEvent,
        id: '2',
        trainingPointCategoryId: 102,
        eventPoints: [{ pointCategoryId: 102, pointCategoryName: 'I.b', point: 2 }],
        sv5tCriteriaId: 200,
        sv5tCriteriaIds: [200],
      },
      {
        ...baseEvent,
        id: '3',
        trainingPointCategoryId: 501,
        eventPoints: [{ pointCategoryId: 501, pointCategoryName: 'V.a', point: 5 }],
        sv5tCriteriaId: 200,
        sv5tCriteriaIds: [200],
      },
    ]

    // Selecting root category 1 matches both child 101 and 102
    const byRoot = filterAdminEvents(events, {
      filters: { pointCategoryIds: ['1'] },
      options: filterOptions,
      eventStates: makeStates(events),
    })
    expect(byRoot.map((e) => e.id)).toEqual(['1', '2'])

    // Selecting root 1 + child 101 narrows strictly to child 101
    const byChild = filterAdminEvents(events, {
      filters: { pointCategoryIds: ['1', '101'] },
      options: filterOptions,
      eventStates: makeStates(events),
    })
    expect(byChild.map((e) => e.id)).toEqual(['1'])

    // Chips omit duplicate parent root when child is selected and remove parent when last child is removed
    const pointChips = buildActiveFanpageFilterChips(
      { pointCategoryIds: ['1', '101'] },
      filterOptions
    )
    expect(pointChips.map((c) => c.label)).toEqual(['ĐRL: I.a Tham gia học thuật'])
    expect(pointChips[0].remove({ pointCategoryIds: ['1', '101'] }).pointCategoryIds).toBeUndefined()

    const bySv5t = filterAdminEvents(events, {
      filters: { criteriaIds: ['200'] },
      options: filterOptions,
      eventStates: makeStates(events),
    })
    expect(bySv5t.map((e) => e.id)).toEqual(['2', '3'])
  })

  it('filters capacity state, attendance mode, restrictions, and diacritic-insensitive search', () => {
    const events: AdminEvent[] = [
      {
        ...baseEvent,
        id: 'avail',
        name: 'Ngày hội Việc làm',
        capacity: 100,
        registeredCount: 40,
        allowSelfCheck: true,
        attendanceMethod: 'STUDENT_PROOF',
        schoolId: 2,
        genderConstraint: true,
      },
      {
        ...baseEvent,
        id: 'almost',
        name: 'Giải chạy Bộ',
        capacity: 100,
        registeredCount: 92,
        allowSelfCheck: false,
        attendanceMethod: 'MANUAL',
        schoolId: null,
        genderConstraint: false,
      },
      {
        ...baseEvent,
        id: 'full',
        name: 'Tập huấn Kỹ năng',
        capacity: 50,
        registeredCount: 50,
        allowSelfCheck: false,
        attendanceMethod: 'MANUAL',
        schoolId: 1,
        genderConstraint: false,
      },
    ]
    const states = makeStates(events)

    expect(
      filterAdminEvents(events, {
        filters: { capacityState: 'ALMOST_FULL' },
        options: filterOptions,
        eventStates: states,
      }).map((e) => e.id)
    ).toEqual(['almost'])

    expect(
      filterAdminEvents(events, {
        filters: { capacityState: 'FULL' },
        options: filterOptions,
        eventStates: states,
      }).map((e) => e.id)
    ).toEqual(['full'])

    expect(
      filterAdminEvents(events, {
        filters: { attendanceMode: 'SELF_CHECK', restrictions: ['SCHOOL_ONLY', 'GENDER_QUOTA'] },
        options: filterOptions,
        eventStates: states,
      }).map((e) => e.id)
    ).toEqual(['avail'])

    expect(
      filterAdminEvents(events, {
        searchTerm: 'ngay hoi viec lam',
        filters: {},
        options: filterOptions,
        eventStates: states,
      }).map((e) => e.id)
    ).toEqual(['avail'])
  })

  it('builds removable chips matching countActiveFanpageFilters', () => {
    const initial = {
      academicYear: '2026 - 2027',
      semesterId: '10',
      eventTypeIds: ['1'],
      capacityState: 'ALMOST_FULL' as const,
      restrictions: ['GENDER_QUOTA' as const],
    }

    const chips = buildActiveFanpageFilterChips(initial, filterOptions)
    expect(countActiveFanpageFilters(initial, filterOptions)).toBe(chips.length)
    expect(chips.map((c) => c.label)).toEqual([
      'Năm học: 2026 - 2027',
      'Học kỳ: HK1',
      'Workshop',
      'Sắp đầy (≥90%)',
      'Giới hạn Nam / Nữ',
    ])

    const afterRemove = chips[0].remove(initial)
    expect(afterRemove.academicYear).toBeUndefined()
    expect(countActiveFanpageFilters(afterRemove, filterOptions)).toBe(4)
  })
})
