import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/features/auth/store/authStore'
import {
  registrationCountsService,
  withRegistrationCounts,
} from '../services/registrationCountsService'

// Fetch once per rendered list, rather than once per card. Keep the original
// event response if counts are unavailable; a failed request never becomes zero.
export function useEventRegistrationCounts<T extends { id: string; capacity?: number }>(
  events: T[],
  single = false,
  refreshInterval: number | false = false
): T[] {
  const { user, isAuthenticated } = useAuthStore()
  const ids = [...new Set(events.map((event) => Number(event.id)))]
    .filter((id) => Number.isSafeInteger(id) && id > 0)
    .sort((a, b) => a - b)
  const { data } = useQuery({
    queryKey: [
      'events',
      'registration-counts',
      isAuthenticated ? (user?.id ?? null) : null,
      single,
      ids,
    ],
    queryFn: async ({ signal }) =>
      single
        ? [await registrationCountsService.getOne(ids[0], signal)]
        : registrationCountsService.getMany(ids, signal),
    enabled: ids.length > 0,
    staleTime: 15_000,
    refetchInterval: refreshInterval,
    retry: false,
  })
  const counts = new Map(data?.map((row) => [String(row.eventId), row]))
  return events.map((event) => withRegistrationCounts(event, counts.get(String(event.id))))
}
