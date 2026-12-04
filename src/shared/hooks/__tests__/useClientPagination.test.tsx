import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useClientPagination } from '../useClientPagination'

const items = Array.from({ length: 45 }, (_, i) => i + 1)
const defaults = { defaultSize: 10, sizes: [10, 20, 50], scope: 'all' }

describe('useClientPagination', () => {
  it('resets on filter and page-size changes and clamps when data shrinks', () => {
    const { result, rerender } = renderHook(
      ({ rows, scope }) => useClientPagination(rows, { ...defaults, scope }),
      { initialProps: { rows: items, scope: 'all' } }
    )
    act(() => result.current.setPage(4))
    expect(result.current.items[0]).toBe(31)
    act(() => result.current.setSize(20))
    expect(result.current.page).toBe(1)
    act(() => result.current.setPage(3))
    rerender({ rows: items.slice(0, 25), scope: 'all' })
    expect(result.current.page).toBe(2)
    rerender({ rows: items, scope: 'filtered' })
    expect(result.current.page).toBe(1)
  })

  it('restores a URL page after loading without overwriting it with an empty result', () => {
    const onChange = vi.fn()
    const { result, rerender } = renderHook(
      ({ rows, loading }) =>
        useClientPagination(rows, {
          ...defaults,
          loading,
          url: { page: '3', size: '20', onChange },
        }),
      { initialProps: { rows: [] as number[], loading: true } }
    )
    expect(onChange).not.toHaveBeenCalled()
    rerender({ rows: items, loading: false })
    expect(result.current.items).toEqual([41, 42, 43, 44, 45])
    expect(result.current.page).toBe(3)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('uses safe defaults for invalid URL values', () => {
    const { result } = renderHook(() =>
      useClientPagination(items, {
        ...defaults,
        url: { page: '-2', size: '999' },
      })
    )
    expect(result.current.page).toBe(1)
    expect(result.current.size).toBe(10)
  })
})
