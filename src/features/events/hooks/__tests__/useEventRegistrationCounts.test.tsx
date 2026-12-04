import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/features/auth/store/authStore'
import { normalizeEvent } from '../../services/eventService'
import { registrationCountsService } from '../../services/registrationCountsService'
import { useEventRegistrationCounts } from '../useEventRegistrationCounts'

const event = normalizeEvent({ id: 1, name: 'Sự kiện', registeredCount: 4 })
const counts = {
  eventId: 1,
  capacity: 20,
  maleQuantity: 10,
  femaleQuantity: 10,
  genderConstraint: true,
  registeredCount: 5,
  maleRegisteredCount: 3,
  femaleRegisteredCount: 2,
  isFull: false,
  isMaleFull: false,
  isFemaleFull: false,
  registrationClosed: false,
}
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { client, wrapper }
}
afterEach(() => {
  vi.restoreAllMocks()
  useAuthStore.setState({ user: null, isAuthenticated: false })
})
it('refreshes total and gender counts together after registration/cancellation invalidates events', async () => {
  const get = vi.spyOn(registrationCountsService, 'getMany').mockResolvedValue([counts])
  const { client, wrapper } = setup()
  const { result, unmount } = renderHook(() => useEventRegistrationCounts([event]), { wrapper })
  await waitFor(() => expect(result.current[0].registeredCount).toBe(5))
  expect(result.current[0].registeredMaleCount).toBe(3)
  get.mockResolvedValueOnce([{ ...counts, registeredCount: 4, maleRegisteredCount: 2 }])
  await act(() => client.invalidateQueries({ queryKey: ['events'] }))
  await waitFor(() => expect(result.current[0].registeredCount).toBe(4))
  expect(result.current[0].registeredMaleCount).toBe(2)
  expect(result.current[0].registeredFemaleCount).toBe(2)
  unmount()
  client.clear()
})
it('does not reuse the previous account counts while the next account request is pending', async () => {
  const get = vi.spyOn(registrationCountsService, 'getMany').mockResolvedValue([counts])
  useAuthStore.setState({ isAuthenticated: true, user: { id: 'account-a' } as any })
  const { client, wrapper } = setup()
  const { result, unmount } = renderHook(() => useEventRegistrationCounts([event]), { wrapper })
  await waitFor(() => expect(result.current[0].registeredCount).toBe(5))
  get.mockImplementationOnce(
    (_ids, signal) =>
      new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(new Error('cancelled')), { once: true })
      })
  )
  act(() => useAuthStore.setState({ user: { id: 'account-b' } as any }))
  await waitFor(() => expect(get).toHaveBeenCalledTimes(2))
  expect(result.current[0].registeredCount).toBe(4)
  unmount()
  client.clear()
})
