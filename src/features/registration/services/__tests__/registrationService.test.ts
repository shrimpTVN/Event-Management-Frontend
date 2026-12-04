import { afterEach, expect, it, vi } from 'vitest'
import { apiClient } from '@/shared'
import { registrationService } from '../registrationService'

afterEach(() => vi.restoreAllMocks())
it('preserves the BE quota conflict without retrying prototype registration endpoints', async () => {
  const conflict = { response: { status: 409, data: { exceptionCode: 'EVENT.005' } } }
  const post = vi.spyOn(apiClient, 'post').mockRejectedValue(conflict)
  await expect(registrationService.registerForEvent('42')).rejects.toBe(conflict)
  expect(post).toHaveBeenCalledExactlyOnceWith('/registrations/me/events/42', undefined)
})
