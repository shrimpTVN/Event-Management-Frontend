import { Building2 as FanpageIcon } from 'lucide-react'
import React from 'react'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'
import type { FanpageSummary } from '../types/fanpageAdmin.types'

interface FanpageProfileHeaderProps {
  fanpage: FanpageSummary
  actions?: React.ReactNode
}

export const FanpageProfileHeader: React.FC<FanpageProfileHeaderProps> = ({ fanpage, actions }) => {
  const displayName = fanpage.fullName || fanpage.name

  const lastSpaceIndex = displayName.trim().lastIndexOf(' ')
  const leadingText = lastSpaceIndex !== -1 ? displayName.trim().substring(0, lastSpaceIndex) : ''
  const lastWord =
    lastSpaceIndex !== -1 ? displayName.trim().substring(lastSpaceIndex + 1) : displayName.trim()

  return (
    <div className="w-full bg-white dark:bg-card border border-border/50 dark:border-border/60 rounded-xl p-3.5 sm:p-6 shadow-[0px_1px_2px_0px_rgba(0,0,0,0.1),0px_2px_4px_0px_rgba(0,0,0,0.1)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-6 text-left">
      {/* Left: Avatar + Fanpage Name + Stats */}
      <div className="flex flex-row items-center gap-3 sm:gap-5 min-w-0 text-left">
        {/* Fanpage Avatar - Compact 56px mobile, 96px desktop */}
        <div className="relative shrink-0">
          {fanpage.avatarUrl ? (
            <img
              src={fanpage.avatarUrl}
              alt={displayName}
              className="h-14 w-14 sm:h-24 sm:w-24 rounded-full object-cover border-2 border-border/80 shadow-2xs p-0.5 bg-white dark:bg-card"
            />
          ) : (
            <div className="h-14 w-14 sm:h-24 sm:w-24 rounded-full bg-gradient-to-br from-[#1B4B8A] to-[#2563EB] text-white font-k2d font-bold text-lg sm:text-2xl flex items-center justify-center shrink-0 border-2 border-border/80 shadow-2xs p-0.5">
              <FanpageIcon className="h-6 w-6 sm:h-10 sm:w-10" aria-hidden="true" />
            </div>
          )}
        </div>

        {/* Title & Metadata */}
        <div className="min-w-0 flex-1">
          <h1 className="font-k2d font-bold text-base sm:text-2xl text-foreground tracking-tight leading-snug">
            {leadingText ? (
              <>
                <span>{leadingText} </span>
                <span className="whitespace-nowrap">
                  <span>{lastWord}</span>
                  <VerifiedBadge className="h-4 w-4 sm:h-5.5 sm:w-5.5 inline-block align-middle ml-1 sm:ml-1.5 -translate-y-0.5 shrink-0" />
                </span>
              </>
            ) : (
              <span className="whitespace-nowrap">
                <span>{displayName}</span>
                <VerifiedBadge className="h-4 w-4 sm:h-5.5 sm:w-5.5 inline-block align-middle ml-1 sm:ml-1.5 -translate-y-0.5 shrink-0" />
              </span>
            )}
          </h1>

          <div className="flex flex-wrap items-center justify-start gap-x-2.5 gap-y-0.5 text-xs sm:text-sm text-muted-foreground mt-1 sm:mt-1.5">
            <div>
              <span className="font-semibold text-foreground">
                {fanpage.followersCount.toLocaleString('vi-VN')}
              </span>{' '}
              <span>người theo dõi</span>
            </div>
            <span>•</span>
            <div>
              <span className="font-semibold text-foreground">{fanpage.eventsCount}</span>{' '}
              <span>sự kiện</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Actions (Horizontal row matching student side layout) */}
      {actions && (
        <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0 justify-stretch sm:justify-end [&>*]:flex-1 sm:[&>*]:flex-initial">
          {actions}
        </div>
      )}
    </div>
  )
}
