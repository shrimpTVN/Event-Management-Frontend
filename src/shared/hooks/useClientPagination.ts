import { useEffect, useRef, useState } from 'react'

export interface PaginationUrlState {
  page?: string | null
  size?: string | null
  onChange?: (page: number, size: number) => void
}

export function useClientPagination<T>(
  items: T[],
  options: {
    defaultSize: number
    sizes: number[]
    scope: string
    loading?: boolean
    url?: PaginationUrlState
    onNavigate?: () => void
  }
) {
  const { defaultSize, sizes, scope, loading, url } = options
  const initialSize = Number(url?.size)
  const [state, setState] = useState({
    scope,
    page: Math.max(1, Number.isSafeInteger(Number(url?.page)) ? Number(url?.page) : 1),
    size: sizes.includes(initialSize) ? initialSize : defaultSize,
  })
  const requestedSize = Number(url?.size ?? state.size)
  const size = sizes.includes(requestedSize) ? requestedSize : defaultSize
  const rawPage = Number(url?.page ?? state.page)
  const requestedPage =
    state.scope === scope && Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1
  const totalPages = Math.max(1, Math.ceil(items.length / size))
  const page = Math.min(requestedPage, totalPages)
  const callbacks = useRef(options)
  callbacks.current = options

  useEffect(() => {
    const scopeChanged = state.scope !== scope
    if (scopeChanged || (!loading && requestedPage !== page)) {
      setState({ scope, page, size })
      callbacks.current.url?.onChange?.(page, size)
    }
  }, [scope, state.scope, loading, requestedPage, page, size])

  const previous = useRef(`${scope}:${page}:${size}`)
  useEffect(() => {
    const key = `${scope}:${page}:${size}`
    if (previous.current !== key) callbacks.current.onNavigate?.()
    previous.current = key
  }, [scope, page, size])

  const update = (nextPage: number, nextSize = size) => {
    setState({ scope, page: nextPage, size: nextSize })
    url?.onChange?.(nextPage, nextSize)
  }
  const offset = (page - 1) * size
  return {
    items: items.slice(offset, offset + size),
    page,
    size,
    totalPages,
    total: items.length,
    offset,
    setPage: (next: number) => update(Math.max(1, Math.min(next, totalPages))),
    setSize: (next: number) => {
      if (sizes.includes(next)) update(1, next)
    },
  }
}
