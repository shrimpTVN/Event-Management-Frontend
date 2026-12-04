import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/shared'
import { normalizeEvent } from '../eventService'
import { registrationCountsService, withRegistrationCounts } from '../registrationCountsService'
import { isGenderQuotaFull } from '../../utils/eventQuota'

const counts = {
  eventId: 1,
  capacity: 20,
  maleQuantity: 10,
  femaleQuantity: 10,
  genderConstraint: true,
  registeredCount: 12,
  maleRegisteredCount: 10,
  femaleRegisteredCount: 2,
  isFull: false,
  isMaleFull: true,
  isFemaleFull: false,
  registrationClosed: false,
}
afterEach(() => vi.restoreAllMocks())
describe('registration counts contract', () => {
  it('maps BE gender counters including zero without confusing them with quotas', () => {
    const event = normalizeEvent({ id: 1, name: 'Event', ...counts, femaleRegisteredCount: 0 })
    expect(event.registeredMaleCount).toBe(10)
    expect(event.registeredFemaleCount).toBe(0)
    expect(isGenderQuotaFull(event, 'MALE')).toBe(true)
    expect(isGenderQuotaFull(event, 'FEMALE')).toBe(false)
    expect(isGenderQuotaFull(event)).toBe(false)
  })
  it('deduplicates IDs and limits each batch to 100', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue([])
    await registrationCountsService.getMany([...Array.from({ length: 101 }, (_, i) => i + 1), 1])
    expect(get).toHaveBeenCalledTimes(2)
    expect(get).toHaveBeenNthCalledWith(1, '/events/registration-counts', {
      params: { ids: Array.from({ length: 100 }, (_, i) => i + 1).join(',') },
      signal: undefined,
    })
    expect(get).toHaveBeenNthCalledWith(2, '/events/registration-counts', {
      params: { ids: '101' },
      signal: undefined,
    })
    get.mockResolvedValueOnce({
      ...counts,
      registeredCount: 0,
      maleRegisteredCount: 0,
      femaleRegisteredCount: 0,
    })
    expect((await registrationCountsService.getOne(1)).registeredCount).toBe(0)
  })
  it('skips empty batches and rejects invalid IDs before making requests', async () => {
    const get = vi.spyOn(apiClient, 'get')
    expect(await registrationCountsService.getMany([])).toEqual([])
    await expect(registrationCountsService.getMany([0])).rejects.toThrow('không hợp lệ')
    expect(get).not.toHaveBeenCalled()
  })
  it('keeps original event counts when an ID is missing and applies authoritative counts otherwise', () => {
    const event = normalizeEvent({ id: 1, name: 'Event', registeredCount: 5 })
    expect(withRegistrationCounts(event)).toBe(event)
    expect(withRegistrationCounts(event, counts)).toMatchObject({
      registeredCount: 12,
      registeredMaleCount: 10,
      registeredFemaleCount: 2,
    })
  })
  it('does not turn failed or malformed responses into zero registrations', async () => {
    const get = vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('offline'))
    await expect(registrationCountsService.getOne(1)).rejects.toThrow('offline')
    get.mockResolvedValueOnce({ ...counts, maleRegisteredCount: -1 })
    await expect(registrationCountsService.getOne(1)).rejects.toThrow('không hợp lệ')
    get.mockResolvedValueOnce({ ...counts, eventId: 2 })
    await expect(registrationCountsService.getOne(1)).rejects.toThrow('không thuộc')
  })
})
