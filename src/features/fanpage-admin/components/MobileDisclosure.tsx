import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'

export function MobileDisclosure({
  title,
  summary,
  children,
}: {
  title: string
  summary?: string
  children: ReactNode
}) {
  const isMobile = useMediaQuery('(max-width: 767px)')
  if (!isMobile) return <>{children}</>

  return (
    <details className="group min-w-0 rounded-xl border border-border bg-card">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        {summary ? (
          <span className="flex min-w-0 flex-col gap-1">
            <span>{title}</span>
            <span className="text-xs font-normal text-muted-foreground">{summary}</span>
          </span>
        ) : (
          title
        )}
        <ChevronDown
          className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="flex min-w-0 flex-col gap-4 border-t border-border p-2 [&>div]:border-0 [&>div]:bg-transparent [&>div]:p-2 [&>div]:shadow-none">
        {children}
      </div>
    </details>
  )
}
