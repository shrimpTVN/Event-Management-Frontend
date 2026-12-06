import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/shared'
import { fanpageAdminService } from '../fanpageAdminService'

afterEach(() => vi.restoreAllMocks())

describe('event backend contract mapping', () => {
  it('reads current BE gender counts for both management and fanpage feed cards', () => {
    const raw = { id: 10, registeredCount: 30, maleRegisteredCount: 12, femaleRegisteredCount: 18 }
    expect(fanpageAdminService.mapEventsToAdminEvents([raw], 7)[0]).toMatchObject({
      registeredCount: 30, registeredMaleCount: 12, registeredFemaleCount: 18,
    })
    expect(fanpageAdminService.mapEventsToFeedPosts([raw], 7)[0]).toMatchObject({
      registeredCount: 30, registeredMaleCount: 12, registeredFemaleCount: 18,
    })
  })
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

  it('uses backend fanpageAvatarUrl or empty fallback in mapEventsToFeedPosts without stale hardcoded logos', () => {
    const [withFanpageAvatar, withoutAvatar] = fanpageAdminService.mapEventsToFeedPosts(
      [
        {
          id: 1,
          name: 'Sự kiện CNTT',
          fanpageName: 'Đoàn Trường CNTT&TT',
          fanpageAvatarUrl: 'https://cdn.example.com/doan-cntt.jpg',
        },
        {
          id: 2,
          name: 'Sự kiện khác',
          fanpageName: 'Đoàn Trường CNTT&TT',
        },
      ],
      1
    )

    expect(withFanpageAvatar.authorAvatarUrl).toBe('https://cdn.example.com/doan-cntt.jpg')
    expect(withoutAvatar.authorAvatarUrl).toBe('')
    expect(withoutAvatar.authorAvatarUrl).not.toContain('u_2_14fdaacdf2da4081')
  })
})
