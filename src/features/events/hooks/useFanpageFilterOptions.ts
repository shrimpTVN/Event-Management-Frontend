import { useQueries } from '@tanstack/react-query'
import { apiClient } from '@/shared'
import type { FilterOption } from '../services/eventFilterOptionsService'

export const fanpageFilterOptionKey = (id: string | number) =>
  ['event-filter-fanpage', String(id)] as const

interface FanpageLabelResponse {
  orgName?: string
  fullName?: string
  name?: string
  avatarUrl?: string
}

export function useFanpageFilterOptions(ids: string[], catalogue: FilterOption[] = []) {
  const byId = new Map(catalogue.map((item) => [String(item.id), item]))
  const missing = ids.filter((id) => !byId.has(id))
  const details = useQueries({
    queries: missing.map((id) => ({
      queryKey: fanpageFilterOptionKey(id),
      queryFn: async ({ signal }: { signal: AbortSignal }): Promise<FilterOption> => {
        const page = await apiClient.get<unknown, FanpageLabelResponse>(
          `/fanpages/${encodeURIComponent(id)}`,
          { signal }
        )
        return {
          id,
          label: page.orgName || page.fullName || page.name || `Fanpage #${id}`,
          avatarUrl: page.avatarUrl,
        }
      },
      staleTime: 5 * 60 * 1000,
      retry: false,
    })),
  })
  details.forEach(({ data }, index) => {
    if (data) byId.set(missing[index], data)
  })
  return ids.map((id) => byId.get(id) ?? { id, label: `Fanpage #${id}` })
}
