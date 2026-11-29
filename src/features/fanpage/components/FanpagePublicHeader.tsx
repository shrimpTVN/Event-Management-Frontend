import { Building2 as FanpageIcon } from 'lucide-react'
import React, { useState } from 'react'
import { Plus, BellRing, MessageSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'
import type { FanpageDetail } from '../types/fanpage.types'

interface FanpagePublicHeaderProps {
  fanpage: FanpageDetail
  onMessageClick?: () => void
  onFollowChange?: (isFollowing: boolean) => void
}

export const FanpagePublicHeader: React.FC<FanpagePublicHeaderProps> = ({
  fanpage,
  onMessageClick,
  onFollowChange,
}) => {
  const [isFollowing, setIsFollowing] = useState(fanpage.isFollowing)
  const [followers, setFollowers] = useState(fanpage.followerCount)

  React.useEffect(() => {
    setIsFollowing(fanpage.isFollowing)
    setFollowers(fanpage.followerCount)
  }, [fanpage.id, fanpage.isFollowing, fanpage.followerCount])

  const handleToggleFollow = () => {
    const nextState = !isFollowing
    setIsFollowing(nextState)
    setFollowers((prev) => (nextState ? prev + 1 : prev - 1))
    onFollowChange?.(nextState)
  }

  const displayName = fanpage.fullName || fanpage.orgName || fanpage.name

  const lastSpaceIndex = displayName.trim().lastIndexOf(' ')
  const leadingText = lastSpaceIndex !== -1 ? displayName.trim().substring(0, lastSpaceIndex) : ''
  const lastWord =
    lastSpaceIndex !== -1 ? displayName.trim().substring(lastSpaceIndex + 1) : displayName.trim()

  return (
    <div className="w-full bg-white dark:bg-card border border-border/50 dark:border-border/60 rounded-xl p-4 sm:p-6 shadow-[0px_1px_2px_0px_rgba(0,0,0,0.1),0px_2px_4px_0px_rgba(0,0,0,0.1)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-6">
      {/* Left: Avatar + Fanpage Name + Stats */}
      <div className="flex flex-row items-center gap-3 sm:gap-5 min-w-0 text-left">
        {/* Avatar 100px */}
        <div className="relative shrink-0">
          {fanpage.avatarUrl ? (
            <img
              src={fanpage.avatarUrl}
              alt={displayName}
              className="h-14 w-14 sm:h-24 sm:w-24 rounded-full object-cover border-2 border-border/80 shadow-2xs p-0.5 bg-white dark:bg-card"
            />
          ) : (
            <div className="flex h-14 w-14 sm:h-24 sm:w-24 items-center justify-center rounded-full border border-border bg-primary/10 text-primary">
              <FanpageIcon className="h-6 w-6 sm:h-10 sm:w-10" aria-hidden="true" />
            </div>
          )}
        </div>

        {/* Title & Metadata */}
        <div className="min-w-0">
          <h1 className="font-k2d font-bold text-base sm:text-2xl text-foreground tracking-tight break-words">
            {leadingText ? (
              <>
                <span>{leadingText} </span>
                <span className="whitespace-nowrap">
                  <span>{lastWord}</span>
                  <VerifiedBadge className="h-5 w-5 sm:h-5.5 sm:w-5.5 inline-block align-middle ml-1.5 -translate-y-0.5 shrink-0" />
                </span>
              </>
            ) : (
              <span className="whitespace-nowrap">
                <span>{displayName}</span>
                <VerifiedBadge className="h-5 w-5 sm:h-5.5 sm:w-5.5 inline-block align-middle ml-1.5 -translate-y-0.5 shrink-0" />
              </span>
            )}
          </h1>

          <div className="flex flex-wrap items-center justify-start gap-x-2.5 gap-y-1 text-xs sm:text-sm text-muted-foreground mt-1.5">
            <div>
              <span className="font-semibold text-foreground">
                {followers.toLocaleString('vi-VN')}
              </span>{' '}
              <span>người theo dõi</span>
            </div>
            <span>•</span>
            <div>
              <span className="font-semibold text-foreground">{fanpage.eventCount}</span>{' '}
              <span>sự kiện</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Actions (Theo dõi, Nhắn tin) */}
      <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto shrink-0 justify-center sm:justify-end">
        {/* Follow Button */}
        <Button
          type="button"
          onClick={handleToggleFollow}
          className={`h-11 sm:h-10 flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 sm:px-5 py-2 text-sm font-semibold rounded-lg transition-all shadow-2xs cursor-pointer whitespace-nowrap min-w-0 ${
            isFollowing
              ? 'bg-muted hover:bg-muted/80 text-foreground border border-border/80'
              : 'bg-[#1B4B8A] hover:bg-[#153a6b] text-white'
          }`}
        >
          {isFollowing ? (
            <>
              <BellRing className="h-4 w-4 text-primary shrink-0" />
              <span className="whitespace-nowrap">Đang theo dõi</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">Theo dõi</span>
            </>
          )}
        </Button>

        {/* Message Button */}
        <Button
          type="button"
          onClick={onMessageClick}
          className="h-11 sm:h-10 flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-sm font-semibold text-[#1B4B8A] dark:text-blue-400 bg-white dark:bg-card border border-[#D1D5DB] dark:border-border hover:bg-muted/60 rounded-lg transition-all shadow-2xs cursor-pointer whitespace-nowrap min-w-0"
        >
          <MessageSquare className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">Nhắn tin</span>
        </Button>
      </div>
    </div>
  )
}
