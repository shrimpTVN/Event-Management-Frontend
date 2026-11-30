import { useEffect, useId, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Calendar, Building2, Clock, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { eventService } from '../services/eventService'
import { fanpageSearchService } from '@/features/fanpage/services/fanpageSearchService'

const RECENT_SEARCHES_KEY = 'ctu_recent_searches'
const MAX_RECENT_SEARCHES = 5

function readRecentSearches(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES)
  } catch {
    return []
  }
}

function writeRecentSearches(items: string[]): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items))
  } catch {
    /* ignore storage quota errors */
  }
}

function saveRecentSearch(term: string): string[] {
  const clean = term.trim()
  if (!clean) return readRecentSearches()
  const existing = readRecentSearches().filter(
    (item) => item.toLowerCase() !== clean.toLowerCase()
  )
  const next = [clean, ...existing].slice(0, MAX_RECENT_SEARCHES)
  writeRecentSearches(next)
  return next
}

function removeRecentSearch(term: string): string[] {
  const next = readRecentSearches().filter((item) => item !== term)
  writeRecentSearches(next)
  return next
}

function clearRecentSearches(): string[] {
  writeRecentSearches([])
  return []
}

interface Suggestion {
  id: string
  name: string
  image?: string
  detail?: string
  kind: 'event' | 'fanpage'
}

export function NavbarSearchAutocomplete({
  mobile = false,
  autoFocus = false,
}: {
  mobile?: boolean
  autoFocus?: boolean
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const keyword = params.get('keyword') || params.get('search') || ''
  const [query, setQuery] = useState(keyword)
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches())
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [composing, setComposing] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()

  useEffect(() => {
    setQuery(keyword)
    setOpen(false)
    setActive(-1)
  }, [keyword])
  useEffect(() => {
    if (autoFocus) input.current?.focus()
  }, [autoFocus])
  useEffect(() => {
    const outside = (event: MouseEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', outside)
    return () => document.removeEventListener('mousedown', outside)
  }, [])
  useEffect(() => {
    if (!open || !query.trim() || composing) return
    let cancelled = false
    const controller = new AbortController()
    const isAbortError = (err: unknown) => {
      if (err instanceof DOMException && err.name === 'AbortError') return true
      if (typeof err === 'object' && err !== null) {
        const record = err as { name?: string; code?: string }
        return (
          record.name === 'AbortError' ||
          record.name === 'CanceledError' ||
          record.code === 'ERR_CANCELED'
        )
      }
      return false
    }
    const timer = setTimeout(async () => {
      const trimmed = query.trim()
      const [events, pages] = await Promise.allSettled([
        eventService.getEvents({
          keyword: trimmed,
          size: 3,
          statuses: ['PUBLISHED'],
          signal: controller.signal,
        }),
        fanpageSearchService.search(trimmed, 3, controller.signal),
      ])
      if (cancelled || controller.signal.aborted) return
      const eventFailed = events.status === 'rejected' && !isAbortError(events.reason)
      const pageFailed = pages.status === 'rejected' && !isAbortError(pages.reason)
      setFailed(eventFailed || pageFailed)
      setSuggestions([
        ...(events.status === 'fulfilled'
          ? events.value.slice(0, 3).map((event): Suggestion => ({
              id: String(event.id),
              name: event.title,
              image: event.bannerUrl,
              kind: 'event',
              detail: [
                event.startTime ? new Date(event.startTime).toLocaleDateString('vi-VN') : '',
                event.organizerFullName || event.organizerName || event.fanpageName,
              ]
                .filter(Boolean)
                .join(' · '),
            }))
          : []),
        ...(pages.status === 'fulfilled'
          ? pages.value.slice(0, 3).map((page): Suggestion => ({
              id: page.id,
              name: page.name,
              image: page.avatarUrl,
              detail: 'Fanpage',
              kind: 'fanpage',
            }))
          : []),
      ])
      setLoading(false)
    }, 250)
    return () => {
      cancelled = true
      controller.abort()
      clearTimeout(timer)
    }
  }, [query, open, composing])

  const submit = (overrideQuery?: string) => {
    const targetQuery = (overrideQuery ?? query).trim()
    if (overrideQuery !== undefined) {
      setQuery(targetQuery)
    }
    if (targetQuery) {
      setRecentSearches(saveRecentSearch(targetQuery))
    }
    setOpen(false)
    input.current?.blur()
    const next = new URLSearchParams(params)
    next.delete('search')
    next.delete('page')
    next.set('tab', 'all')
    if (targetQuery) next.set('keyword', targetQuery)
    else next.delete('keyword')
    const normalized = location.pathname.replace(/\/+$/, '') || '/'
    const onSearchPage = ['/events', '/events/search', '/search'].includes(normalized)
    const currentFromIdx =
      typeof window.history.state?.idx === 'number' ? window.history.state.idx : undefined
    const nextState = onSearchPage
      ? location.state
      : { from: `${location.pathname}${location.search}`, fromIdx: currentFromIdx }
    const shouldReplace = mobile && onSearchPage
    if (shouldReplace || nextState != null) {
      navigate(`/search?${next}`, { replace: shouldReplace, state: nextState })
    } else {
      navigate(`/search?${next}`)
    }
  }
  const select = (item: Suggestion) => {
    setOpen(false)
    navigate(`/${item.kind === 'event' ? 'events' : 'fanpage'}/${item.id}`)
  }
  const hasQuery = Boolean(query.trim())
  const expanded = open && hasQuery
  const showRecentPanel = open && !hasQuery && recentSearches.length > 0
  return (
    <div
      ref={container}
      className={
        mobile
          ? 'relative min-w-0 flex-1'
          : 'relative mx-8 hidden min-w-0 max-w-xl flex-1 items-center md:flex'
      }
    >
      <form
        role="search"
        aria-label="Tìm kiếm sự kiện và fanpage"
        className="relative flex w-full items-center rounded-xl border border-border bg-muted/30 transition-all focus-within:border-primary focus-within:bg-background focus-within:ring-2 focus-within:ring-primary/15"
        onSubmit={(event) => {
          event.preventDefault()
          if (!composing) submit()
        }}
      >
        <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted-foreground" />
        <Input
          ref={input}
          role={mobile ? 'searchbox' : 'combobox'}
          type={mobile ? 'search' : 'text'}
          enterKeyHint="search"
          aria-label="Tìm kiếm sự kiện và fanpage"
          placeholder="Tìm kiếm sự kiện, fanpage…"
          aria-autocomplete="list"
          aria-expanded={expanded || showRecentPanel}
          aria-controls={expanded && !loading ? listId : undefined}
          aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setSuggestions([])
            setLoading(Boolean(event.target.value.trim()))
            setFailed(false)
            setActive(-1)
            setOpen(true)
          }}
          onFocus={() => {
            setActive(-1)
            setRecentSearches(readRecentSearches())
            if (query.trim()) {
              setOpen(true)
              setLoading(true)
            } else if (readRecentSearches().length > 0) {
              setOpen(true)
            }
          }}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' || event.key === 'Tab') {
              setOpen(false)
              setActive(-1)
            }
            if (composing || event.nativeEvent.isComposing) return
            if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && suggestions.length) {
              event.preventDefault()
              setOpen(true)
              setActive((index) =>
                event.key === 'ArrowDown'
                  ? (index + 1) % suggestions.length
                  : index <= 0
                    ? suggestions.length - 1
                    : index - 1
              )
            }
            if (event.key === 'Enter' && expanded && active >= 0 && suggestions[active]) {
              event.preventDefault()
              select(suggestions[active])
            }
          }}
          className={`w-full min-w-0 border-0 bg-transparent shadow-none focus-visible:ring-0 focus-visible:ring-offset-0 pl-10 ${hasQuery ? 'pr-24' : query ? 'pr-10' : 'pr-3'} text-foreground placeholder:text-gray-400 [&::-webkit-search-cancel-button]:appearance-none ${mobile ? 'h-11 text-base' : 'h-10 text-sm'}`}
        />
        {query && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Xóa từ khóa"
            className={`absolute ${hasQuery ? 'right-14' : 'right-1'} h-8 w-8 text-muted-foreground hover:text-foreground`}
            onClick={() => {
              setQuery('')
              setSuggestions([])
              setOpen(readRecentSearches().length > 0)
              setActive(-1)
              input.current?.focus()
            }}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
        {hasQuery && (
          <Button
            type="submit"
            variant="ghost"
            aria-label="Thực hiện tìm kiếm"
            className="absolute right-1.5 h-7 px-2.5 text-xs font-semibold rounded-lg bg-primary/10 text-primary hover:bg-primary/20"
          >
            Tìm
          </Button>
        )}
      </form>
      {showRecentPanel && (
        <div className="absolute inset-x-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-border bg-background text-left shadow-lg">
          <div className="flex items-center justify-between px-3 pt-2.5 pb-1">
            <span className="text-xs font-medium text-muted-foreground">Tìm kiếm gần đây</span>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setRecentSearches(clearRecentSearches())
                setOpen(false)
              }}
              className="text-xs font-medium text-primary hover:underline cursor-pointer"
            >
              Xóa lịch sử
            </button>
          </div>
          <div className="p-1.5 flex flex-col gap-0.5">
            {recentSearches.map((term) => (
              <div
                key={term}
                className="group flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/70 transition-colors"
              >
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => submit(term)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left text-sm text-foreground cursor-pointer"
                >
                  <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{term}</span>
                </button>
                <button
                  type="button"
                  aria-label={`Xóa từ khóa gần đây ${term}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setRecentSearches(removeRecentSearch(term))}
                  className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      {expanded && (
        <div className="absolute inset-x-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-border bg-background text-left shadow-lg">
          {loading ? (
            <p role="status" className="p-4 text-sm text-muted-foreground">
              Đang tìm kiếm…
            </p>
          ) : (
            <>
              <div
                id={listId}
                role="listbox"
                aria-label="Gợi ý tìm kiếm"
                className="max-h-[min(60dvh,420px)] overflow-y-auto p-2"
              >
                {(['event', 'fanpage'] as const).map((kind) => (
                  <div
                    key={kind}
                    role="group"
                    aria-label={kind === 'event' ? 'Sự kiện' : 'Fanpage'}
                  >
                    {suggestions.some((item) => item.kind === kind) && (
                      <p className="px-2 py-2 text-xs font-medium text-muted-foreground">
                        {kind === 'event' ? 'Sự kiện' : 'Fanpage'}
                      </p>
                    )}
                    {suggestions.map((item, index) =>
                      item.kind !== kind ? null : (
                        <Button
                          key={`${kind}-${item.id}`}
                          type="button"
                          variant="ghost"
                          role="option"
                          id={`${listId}-${index}`}
                          aria-selected={active === index}
                          aria-label={item.name}
                          tabIndex={-1}
                          onMouseDown={(event) => event.preventDefault()}
                          onMouseEnter={() => setActive(index)}
                          onClick={() => select(item)}
                          className={`h-auto w-full min-w-0 justify-start gap-3 whitespace-normal px-2 py-2 text-left ${active === index ? 'bg-primary/5' : ''}`}
                        >
                          {item.image ? (
                            <img
                              src={item.image}
                              alt=""
                              className={`h-10 w-10 shrink-0 object-cover ${kind === 'fanpage' ? 'rounded-full' : 'rounded-lg'}`}
                            />
                          ) : (
                            <span
                              className={`flex h-10 w-10 shrink-0 items-center justify-center bg-primary/10 text-primary ${kind === 'fanpage' ? 'rounded-full' : 'rounded-lg'}`}
                            >
                              {kind === 'event' ? (
                                <Calendar className="h-5 w-5" />
                              ) : (
                                <Building2 className="h-5 w-5" />
                              )}
                            </span>
                          )}
                          <span className="flex min-w-0 flex-1 flex-col gap-1">
                            <span className="line-clamp-2 text-sm font-medium">{item.name}</span>
                            <span className="truncate text-xs font-normal text-muted-foreground">
                              {item.detail}
                            </span>
                          </span>
                        </Button>
                      )
                    )}
                  </div>
                ))}
                {!suggestions.length && (
                  <p className="p-3 text-sm text-muted-foreground">
                    {failed
                      ? 'Chưa tải được gợi ý. Bạn vẫn có thể tìm kiếm.'
                      : 'Chưa có kết quả phù hợp'}
                  </p>
                )}
                {failed && suggestions.length > 0 && (
                  <p className="px-2 py-1 text-xs text-muted-foreground">
                    Chưa tải được đầy đủ gợi ý.
                  </p>
                )}
              </div>
            </>
          )}
          <Button
            variant="ghost"
            className="h-auto min-h-11 w-full justify-start whitespace-normal rounded-none border-t border-border px-4 py-3 text-sm text-primary"
            onClick={submit}
          >
            Xem tất cả kết quả cho “{query.trim()}”
          </Button>
        </div>
      )}
    </div>
  )
}
