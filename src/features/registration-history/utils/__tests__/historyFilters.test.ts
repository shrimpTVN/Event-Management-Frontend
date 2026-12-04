import { describe, expect, it } from 'vitest'
import type { EventFilterOptions } from '@/features/events/services/eventFilterOptionsService'
import type { RegisteredEventItem } from '../../types/history.types'
import {
  extractHistoryOrganizers,
  historyFilterChipItems,
  matchesHistoryFilters,
  removeHistoryFilter,
} from '../historyFilters'

const options: EventFilterOptions = {
  academicYears: [],
  semesters: [],
  eventTypes: [
    { id: 2, label: 'Workshop' },
    { id: 3, label: 'Hội thảo' },
  ],
  fanpages: [],
  criterias: [
    { id: 40, label: 'Tình nguyện tốt', scope: 'UNIVERSITY', childIds: [40, 401] },
    { id: 6040, label: 'Tình nguyện tốt', scope: 'FACULTY', childIds: [6040, 6401] },
  ],
  pointCategories: [
    { id: 10, label: 'Mục I · Học tập', level: 0, childIds: [10, 11, 12, 111, 121] },
    { id: 11, label: 'Mục I.a', level: 1, parentCategoryId: 10, childIds: [11, 111] },
    { id: 12, label: 'Mục I.b', level: 1, parentCategoryId: 10, childIds: [12, 121] },
  ],
}

const sampleEvents: RegisteredEventItem[] = [
  {
    id: 'reg-1',
    eventId: 101,
    title: 'Workshop AI',
    status: 'REGISTERED',
    startsAt: '2026-11-20T08:00:00+07:00',
    eventTypeId: 2,
    eventTypeName: 'Workshop',
    fanpageId: '7',
    organizer: { name: 'CLB Tin học' },
    attendanceMethod: 'STUDENT_PROOF',
    allowSelfCheck: true,
    benefits: ['+5 ĐRL mục I.a', 'Tiêu chuẩn SV5T: Tình nguyện tốt'],
    pointsCategory: 'ĐRL: +5đ Mục I.a',
    criteriaId: 401,
    criteriaSv5t: 'Cấp ĐHCT · Tình nguyện tốt',
    eventPoints: [{ pointCategoryId: 111, point: 5 }],
  },
  {
    id: 'reg-2',
    eventId: 102,
    title: 'Hội thảo Nghiên cứu',
    status: 'COMPLETED',
    startsAt: '2026-10-15T14:00:00+07:00',
    checkInAt: '2026-10-15T14:05:00+07:00',
    eventTypeId: 3,
    eventTypeName: 'Hội thảo',
    fanpageId: '9',
    organizer: { name: 'Đoàn Trường CNTT' },
    attendanceMethod: 'MANUAL',
    allowSelfCheck: false,
    benefits: ['+3 ĐRL mục I.b'],
    pointsCategory: 'ĐRL: +3đ Mục I.b',
    eventPoints: [{ pointCategoryId: 121, point: 3 }],
  },
]

describe('historyFilters', () => {
  it('filters by date range, attendance state, attendance mode, event type, and organizer', () => {
    expect(
      sampleEvents.filter((e) =>
        matchesHistoryFilters(e, { dateHappenFrom: '2026-11-01', dateHappenTo: '2026-11-30' }, options)
      )
    ).toEqual([sampleEvents[0]])

    expect(
      sampleEvents.filter((e) =>
        matchesHistoryFilters(e, { attendanceStates: ['UNCHECKED'] }, options)
      )
    ).toEqual([sampleEvents[0]])

    expect(
      sampleEvents.filter((e) =>
        matchesHistoryFilters(e, { attendanceStates: ['CHECKED_IN_OR_PROOF'] }, options)
      )
    ).toEqual([sampleEvents[1]])

    expect(
      sampleEvents.filter((e) =>
        matchesHistoryFilters(e, { attendanceModes: ['SELF_PROOF'] }, options)
      )
    ).toEqual([sampleEvents[0]])

    expect(
      sampleEvents.filter((e) =>
        matchesHistoryFilters(e, { attendanceModes: ['MANUAL'], eventTypeIds: ['3'], fanpageIds: ['9'] }, options)
      )
    ).toEqual([sampleEvents[1]])
  })

  it('matches hierarchical ĐRL categories and scoped SV5T criteria', () => {
    expect(
      sampleEvents.filter((e) =>
        matchesHistoryFilters(e, { pointCategoryIds: ['10', '11'] }, options)
      )
    ).toEqual([sampleEvents[0]])

    expect(
      sampleEvents.filter((e) => matchesHistoryFilters(e, { criteriaIds: ['40'] }, options))
    ).toEqual([sampleEvents[0]])
    expect(
      sampleEvents.filter((e) => matchesHistoryFilters(e, { criteriaIds: ['6040'] }, options))
    ).toEqual([])
  })

  it('suppresses redundant ĐRL parent chips and cleans parent when removing the last selected child', () => {
    const organizers = extractHistoryOrganizers(sampleEvents)
    expect(organizers).toEqual([
      { id: '7', label: 'CLB Tin học' },
      { id: '9', label: 'Đoàn Trường CNTT' },
    ])

    const chips = historyFilterChipItems(
      { pointCategoryIds: ['10', '11'], fanpageIds: ['7', '9'] },
      options,
      organizers
    )
    expect(chips).toEqual([
      { id: 'pointCategoryIds:11', key: 'pointCategoryIds', label: 'Mục I.a', itemValue: '11' },
      { id: 'fanpageIds:7', key: 'fanpageIds', label: 'CLB Tin học', itemValue: '7' },
      { id: 'fanpageIds:9', key: 'fanpageIds', label: 'Đoàn Trường CNTT', itemValue: '9' },
    ])

    expect(
      removeHistoryFilter({ pointCategoryIds: ['10', '11'] }, 'pointCategoryIds', '11', options)
    ).toEqual({})
    expect(
      removeHistoryFilter({ pointCategoryIds: ['10', '11', '12'] }, 'pointCategoryIds', '11', options)
    ).toEqual({ pointCategoryIds: ['10', '12'] })
    expect(
      removeHistoryFilter({ fanpageIds: ['7', '9'] }, 'fanpageIds', '7', options)
    ).toEqual({ fanpageIds: ['9'] })
  })

  it('filters by academicYear and semesterId in Nâng cao and clears semesterId with academicYear', () => {
    const termOptions: EventFilterOptions = {
      ...options,
      semesters: [
        { id: 1, number: 1, label: 'HK1', academicYear: '2026 - 2027' },
        { id: 2, number: 2, label: 'HK2', academicYear: '2025 - 2026' },
      ],
    }
    const datedEvents: RegisteredEventItem[] = [
      { ...sampleEvents[0], semesterId: 1, academicYear: '2026 - 2027' },
      { ...sampleEvents[1], semesterId: 2, academicYear: '2025 - 2026' },
    ]
    expect(
      datedEvents.filter((e) =>
        matchesHistoryFilters(e, { academicYear: '2026 - 2027', semesterId: '1' }, termOptions)
      )
    ).toEqual([datedEvents[0]])
    expect(
      historyFilterChipItems({ academicYear: '2026 - 2027', semesterId: '1' }, termOptions)
    ).toEqual([
      { id: 'academicYear', key: 'academicYear', label: '2026 - 2027' },
      { id: 'semesterId', key: 'semesterId', label: 'HK1' },
    ])
    expect(
      removeHistoryFilter({ academicYear: '2026 - 2027', semesterId: '1' }, 'academicYear')
    ).toEqual({})
  })
})
