import React from 'react'

export function textContainsKeyword(text?: string | null, keyword?: string): boolean {
  const trimmed = keyword?.trim()
  if (!text || !trimmed) return false
  return text.toLowerCase().includes(trimmed.toLowerCase())
}

export function extractKeywordSnippet(
  text?: string | null,
  keyword?: string,
  radius = 55
): string | null {
  const trimmed = keyword?.trim()
  if (!text || !trimmed) return null

  const normalized = text.replace(/\s+/g, ' ').trim()
  const index = normalized.toLowerCase().indexOf(trimmed.toLowerCase())
  if (index === -1) return null

  let start = Math.max(0, index - radius)
  let end = Math.min(normalized.length, index + trimmed.length + radius)

  if (start > 0) {
    const nextSpace = normalized.indexOf(' ', start)
    if (nextSpace !== -1 && nextSpace < index) {
      start = nextSpace + 1
    }
  }

  if (end < normalized.length) {
    const prevSpace = normalized.lastIndexOf(' ', end)
    if (prevSpace > index + trimmed.length) {
      end = prevSpace
    }
  }

  return `${start > 0 ? '…' : ''}${normalized.slice(start, end).trim()}${end < normalized.length ? '…' : ''}`
}

/**
 * Splits `text` on case-insensitive matches of `keyword` and wraps each match
 * in a subtle `<mark>` highlight without altering layout or spacing.
 */
export function renderHighlightedText(text: string, keyword?: string): React.ReactNode {
  const trimmed = keyword?.trim()
  if (!text || !trimmed) return text

  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escaped})`, 'gi')
  const parts = text.split(regex)
  if (parts.length <= 1) return text

  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <mark
        key={index}
        className="rounded-sm bg-amber-200/70 dark:bg-amber-400/25 px-0.5 text-inherit font-semibold"
      >
        {part}
      </mark>
    ) : (
      part
    )
  )
}
