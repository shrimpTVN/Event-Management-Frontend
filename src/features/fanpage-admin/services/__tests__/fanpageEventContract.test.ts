import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/shared'
import { fanpageAdminService } from '../fanpageAdminService'

afterEach(() => vi.restoreAllMocks())

describe('event backend contract mapping', () => {
  it('preserves registration restrictions and the single backend criterion when editing', () => {
    const [event] = fanpageAdminService.mapEventsToAdminEvents(
      [
        {
          id: 10,
          name: 'Tình nguyện',
          dateHappen: '2030-01-03T08:00:00+07:00',
          genderConstraint: true,
          maleQuantity: 40,
          femaleQuantity: 60,
          schoolId: 8,
          schoolName: 'CNTT',
          criteriaId: 20,
          allowSelfCheck: false,
        },
      ],
      7
    )
    expect(event).toMatchObject({
      genderConstraint: true,
      maleQuantity: 40,
      femaleQuantity: 60,
      schoolId: 8,
      schoolName: 'CNTT',
      sv5tCriteriaId: 20,
      sv5tCriteriaIds: [20],
      allowSelfCheck: false,
    })
  })

  it('requests point categories for the selected semester and keeps existing callers compatible', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue([])
    await fanpageAdminService.getPointCategories(12)
    expect(get).toHaveBeenLastCalledWith('/point-categories', { params: { semesterId: 12 } })
    await fanpageAdminService.getPointCategories()
    expect(get).toHaveBeenLastCalledWith('/point-categories', undefined)
  })
})
