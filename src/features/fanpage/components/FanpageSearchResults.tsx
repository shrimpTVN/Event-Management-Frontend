import { Link } from 'react-router-dom'
import { BellRing, Building2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  extractKeywordSnippet,
  renderHighlightedText,
  textContainsKeyword,
} from '@/shared/utils/highlightText'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { FanpageSearchItem } from '../services/fanpageSearchService'

const orgLabel = (type: string) =>
  ({ YOUTH_UNION: 'Đoàn / Hội', CLUB: 'Câu lạc bộ' })[type as 'YOUTH_UNION' | 'CLUB'] || type

export function FanpageSearchResults({
  items,
  followedIds,
  highlightKeyword,
  isAuthenticated = false,
  pendingFollowId = null,
  onToggleFollow,
}: {
  items: FanpageSearchItem[]
  followedIds: Set<string>
  highlightKeyword?: string
  isAuthenticated?: boolean
  pendingFollowId?: string | null
  onToggleFollow?: (fanpageId: string, currentlyFollowing: boolean) => void
}) {
  return (
    <div className="flex flex-col gap-2" aria-label="Kết quả fanpage">
      {items.map((item) => {
        const isFollowed = followedIds.has(item.id)
        const isPending = pendingFollowId === item.id
        const descriptionSnippet =
          highlightKeyword && !textContainsKeyword(item.name, highlightKeyword)
            ? extractKeywordSnippet(item.description, highlightKeyword, 55)
            : null
        return (
          <div
            key={item.id}
            className="group flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border/70 bg-white dark:bg-card p-3 hover:border-primary/30 hover:shadow-xs transition-all sm:p-3.5"
          >
            <Link
              to={`/fanpage/${item.id}`}
              className="flex min-w-0 flex-1 items-center gap-3"
            >
              {item.avatarUrl ? (
                <img
                  src={item.avatarUrl}
                  alt=""
                  className="h-11 w-11 shrink-0 rounded-full object-cover border border-border/50"
                />
              ) : (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Building2 className="h-5 w-5" />
                </span>
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <h3 className="font-heading text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                  {highlightKeyword ? renderHighlightedText(item.name, highlightKeyword) : item.name}
                </h3>
                {item.orgType && (
                  <p className="text-xs text-muted-foreground">{orgLabel(item.orgType)}</p>
                )}
                {descriptionSnippet && (
                  <p className="line-clamp-1 text-xs text-muted-foreground/90 mt-0.5">
                    {renderHighlightedText(descriptionSnippet, highlightKeyword)}
                  </p>
                )}
              </div>
            </Link>
            {isAuthenticated && onToggleFollow ? (
              <button
                type="button"
                disabled={isPending}
                aria-label={isFollowed ? `Bỏ theo dõi ${item.name}` : `Theo dõi ${item.name}`}
                aria-pressed={isFollowed}
                onClick={() => onToggleFollow(item.id, isFollowed)}
                className={`h-8 shrink-0 whitespace-nowrap inline-flex items-center justify-center rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-60 ${
                  isFollowed
                    ? 'px-3 gap-1.5 bg-muted text-muted-foreground hover:bg-muted/80'
                    : 'px-3.5 bg-[#EFF5FC] hover:bg-[#EFF5FC]/80 text-[#065C85] dark:bg-blue-950/40 dark:text-blue-300'
                }`}
              >
                {isFollowed ? (
                  <>
                    <BellRing className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>Đã theo dõi</span>
                  </>
                ) : (
                  <span>Theo dõi</span>
                )}
              </button>
            ) : (
              isFollowed && (
                <span className="h-8 shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg bg-muted px-3 text-xs font-medium text-muted-foreground">
                  <BellRing className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>Đã theo dõi</span>
                </span>
              )
            )}
          </div>
        )
      })}
    </div>
  )
}

export interface FanpageInlineFiltersProps {
  orgTypes: string[]
  orgType: string
  following: string
  authenticated: boolean
  onChange: (orgType: string, following: string) => void
  className?: string
}

export function FanpageInlineFilters({
  orgTypes,
  orgType,
  following,
  authenticated,
  onChange,
  className = '',
}: FanpageInlineFiltersProps) {
  return (
    <div
      className={`grid w-full ${authenticated ? 'grid-cols-2' : 'grid-cols-1'} items-center gap-2 sm:flex sm:w-auto sm:flex-wrap ${className}`}
    >
      <Select
        value={orgType || 'all'}
        onValueChange={(value) => onChange(value === 'all' ? '' : value, following)}
      >
        <SelectTrigger
          aria-label="Loại đơn vị"
          className="h-10 sm:h-9 w-full sm:w-auto sm:min-w-[132px] rounded-lg border-border/80 bg-background px-2.5 text-xs font-medium cursor-pointer"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          <SelectItem value="all">Tất cả đơn vị</SelectItem>
          {orgTypes.map((type) => (
            <SelectItem key={type} value={type}>
              {orgLabel(type)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {authenticated && (
        <Select
          value={following || 'all'}
          onValueChange={(value) => onChange(orgType, value === 'all' ? '' : value)}
        >
          <SelectTrigger
            aria-label="Trạng thái theo dõi"
            className="h-10 sm:h-9 w-full sm:w-auto sm:min-w-[132px] rounded-lg border-border/80 bg-background px-2.5 text-xs font-medium cursor-pointer"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            <SelectItem value="all">Tất cả fanpage</SelectItem>
            <SelectItem value="yes">Đã theo dõi</SelectItem>
            <SelectItem value="no">Chưa theo dõi</SelectItem>
          </SelectContent>
        </Select>
      )}
    </div>
  )
}

export function FanpageActiveFilterChips({
  orgType,
  following,
  onChange,
}: {
  orgType: string
  following: string
  onChange: (orgType: string, following: string) => void
}) {
  const count = Number(Boolean(orgType)) + Number(Boolean(following))
  if (count === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {orgType && (
        <Button
          variant="ghost"
          aria-label="Bỏ lọc loại đơn vị"
          className="h-7 bg-primary/5 px-2.5 text-xs text-primary"
          onClick={() => onChange('', following)}
        >
          {orgLabel(orgType)} ×
        </Button>
      )}
      {following && (
        <Button
          variant="ghost"
          aria-label="Bỏ lọc theo dõi"
          className="h-7 bg-primary/5 px-2.5 text-xs text-primary"
          onClick={() => onChange(orgType, '')}
        >
          {following === 'yes' ? 'Đã theo dõi' : 'Chưa theo dõi'} ×
        </Button>
      )}
      <Button variant="ghost" className="h-7 px-2.5 text-xs" onClick={() => onChange('', '')}>
        Xóa lọc fanpage
      </Button>
    </div>
  )
}

export function FanpageSearchFilters(props: FanpageInlineFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <FanpageInlineFilters {...props} />
      <FanpageActiveFilterChips
        orgType={props.orgType}
        following={props.following}
        onChange={props.onChange}
      />
    </div>
  )
}
