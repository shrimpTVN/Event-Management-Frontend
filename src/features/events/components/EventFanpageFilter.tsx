import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Check, ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuthStore } from '@/features/auth'
import { fanpageSearchService } from '@/features/fanpage/services/fanpageSearchService'
import { cn } from '@/shared/utils/cn'
import { fanpageFilterOptionKey, useFanpageFilterOptions } from '../hooks/useFanpageFilterOptions'
import type { FilterOption } from '../services/eventFilterOptionsService'

interface Props {
  options?: FilterOption[]
  selectedIds: string[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onChange: React.Dispatch<React.SetStateAction<string[]>>
}

export function EventFanpageFilter({
  options = [],
  selectedIds,
  open,
  onOpenChange,
  onChange,
}: Props) {
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const rowsContainer = useRef<HTMLDivElement>(null)
  const pendingFocus = useRef<{ id: string; preventScroll: boolean } | null>(null)
  const panelId = useId()
  const client = useQueryClient()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const userId = useAuthStore((state) => state.user?.id)
  const selected = useFanpageFilterOptions(open ? selectedIds : [], options)
  const selectedIdSet = new Set(selectedIds)
  const term = search.trim()

  useEffect(() => {
    if (!open) {
      setSearch('')
      setDebouncedSearch('')
      return
    }
    const timeout = setTimeout(() => setDebouncedSearch(term), 250)
    return () => clearTimeout(timeout)
  }, [open, term])

  useLayoutEffect(() => {
    const focus = pendingFocus.current
    if (!focus) return
    pendingFocus.current = null
    const row = Array.from(
      rowsContainer.current?.querySelectorAll<HTMLButtonElement>('[data-fanpage-id]') ?? []
    ).find((button) => button.dataset.fanpageId === focus.id)
    const target = row ?? searchInput.current
    target?.focus({ preventScroll: focus.preventScroll })
  }, [selectedIds])

  const following = useQuery({
    queryKey: ['event-filter-fanpages', 'following', userId],
    queryFn: ({ signal }) => fanpageSearchService.following(signal),
    staleTime: 5 * 60 * 1000,
    enabled: open && isAuthenticated,
  })
  const results = useQuery({
    queryKey: ['event-filter-fanpages', 'search', debouncedSearch],
    queryFn: ({ signal }) => fanpageSearchService.search(debouncedSearch, 25, signal),
    staleTime: 30_000,
    enabled: open && Boolean(debouncedSearch) && debouncedSearch === term,
    retry: false,
  })

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => {
      if (typeof containerRef.current?.scrollIntoView === 'function') {
        containerRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' })
      }
    }, 50)
    return () => window.clearTimeout(timer)
  }, [open, following.data])
  const followed = isAuthenticated
    ? (following.data ?? []).map((page) => ({
        id: page.id,
        label: page.name,
        avatarUrl: page.avatarUrl,
      }))
    : []
  const followedIds = new Set(followed.map((page) => String(page.id)))
  const availableFollowed = followed.filter((page) => !selectedIdSet.has(String(page.id)))
  const availableOptions = options.filter(
    (page) => !followedIds.has(String(page.id)) && !selectedIdSet.has(String(page.id))
  )
  const availableResults = (results.data ?? [])
    .filter((page) => !selectedIdSet.has(page.id))
    .map((page) => ({ id: page.id, label: page.name, avatarUrl: page.avatarUrl }))
  const searching = Boolean(term) && (term !== debouncedSearch || results.isFetching)

  const toggle = (page: FilterOption) => {
    const id = String(page.id)
    client.setQueryData(fanpageFilterOptionKey(id), page)
    onChange((ids) =>
      ids.includes(id) ? ids.filter((selectedId) => selectedId !== id) : [...ids, id]
    )
  }

  const renderRows = (rows: FilterOption[]) =>
    rows.map((page) => {
      const id = String(page.id)
      const checked = selectedIdSet.has(id)
      return (
        <Button
          key={page.id}
          type="button"
          variant="chip"
          role="checkbox"
          aria-checked={checked}
          data-fanpage-id={id}
          onClick={(event) => {
            if (document.activeElement === event.currentTarget) {
              pendingFocus.current = { id, preventScroll: event.detail > 0 }
            }
            toggle(page)
          }}
          className="h-auto min-h-10 w-full justify-start gap-2 whitespace-normal px-2 py-1.5 text-left text-xs font-medium text-foreground"
        >
          <span
            aria-hidden="true"
            className={cn(
              'grid h-4 w-4 shrink-0 place-items-center rounded-sm border',
              checked
                ? 'border-brand-subtle-foreground/40 bg-brand-subtle text-brand-subtle-foreground'
                : 'border-muted-foreground/60'
            )}
          >
            {checked && <Check className="h-3 w-3" />}
          </span>
          {page.avatarUrl ? (
            <img
              src={page.avatarUrl}
              alt=""
              className="h-6 w-6 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-muted">
              <Building2 aria-hidden="true" className="h-3.5 w-3.5 text-muted-foreground" />
            </span>
          )}
          <span className="min-w-0 flex-1 break-words">{page.label}</span>
        </Button>
      )
    })

  return (
    <div ref={containerRef} className="flex min-w-0 flex-col gap-2">
      <p className="text-xs font-medium text-muted-foreground">Đơn vị tổ chức (Fanpage)</p>
      <Button
        ref={trigger}
        type="button"
        variant="outline"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenChange(!open)}
        className="h-10 justify-between gap-2 px-3 text-xs"
      >
        {selectedIds.length > 0 ? `Đã chọn ${selectedIds.length} fanpage` : 'Chọn fanpage'}
        <ChevronDown
          aria-hidden="true"
          className={cn('h-4 w-4 text-muted-foreground', open && 'rotate-180')}
        />
      </Button>
      <div id={panelId} hidden={!open}>
        {open && (
          <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-2">
            <Input
              ref={searchInput}
              type="search"
              aria-label="Tìm fanpage"
              placeholder="Tìm theo tên fanpage"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-9 text-xs"
            />
            <div ref={rowsContainer} className="max-h-52 overflow-y-auto overscroll-contain px-0.5">
              {selected.length > 0 && (
                <section
                  aria-label={`Đã chọn (${selected.length})`}
                  className="border-b border-border pb-1"
                >
                  <h4 className="px-2 py-1 text-xs font-semibold text-foreground">
                    Đã chọn ({selected.length})
                  </h4>
                  {renderRows(selected)}
                </section>
              )}
              {term ? (
                searching ? (
                  <p role="status" className="p-2 text-xs text-muted-foreground">
                    Đang tìm fanpage…
                  </p>
                ) : results.isError ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void results.refetch()}
                  >
                    Tìm lại fanpage
                  </Button>
                ) : availableResults.length > 0 ? (
                  renderRows(availableResults)
                ) : results.data?.length ? (
                  <p role="status" className="p-2 text-xs text-muted-foreground">
                    Các fanpage phù hợp đã được chọn.
                  </p>
                ) : (
                  <p role="status" className="p-2 text-xs text-muted-foreground">
                    Không tìm thấy fanpage phù hợp.
                  </p>
                )
              ) : (
                <>
                  {availableFollowed.length > 0 && (
                    <>
                      <p className="px-2 py-1 text-xs font-medium text-muted-foreground">
                        Đang theo dõi
                      </p>
                      {renderRows(availableFollowed)}
                    </>
                  )}
                  {availableFollowed.length > 0 && availableOptions.length > 0 && (
                    <p className="px-2 py-1 text-xs font-medium text-muted-foreground">
                      Fanpage khác
                    </p>
                  )}
                  {renderRows(availableOptions)}
                </>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-end"
              onClick={() => {
                onOpenChange(false)
                trigger.current?.focus()
              }}
            >
              Xong
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
