import { Building2 as FanpageIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { TextTooltip } from '@/components/ui/text-tooltip'
import { PosterBackdrop } from '@/features/events/components/PosterBackdrop'
import { useEventBenefitLines } from '@/features/events/components/useEventBenefitLines'
import {
  RegistrationDeadline,
  useRegistrationDeadline,
} from '@/features/events/components/RegistrationDeadline'
import React, { useState, useRef, useMemo, useEffect } from 'react'
import {
  Calendar as CalendarIcon,
  MapPin,
  Gift,
  Users,
  MessageSquare,
  Share2,
  BarChart3,
  MoreHorizontal,
  Check,
  Pencil,
  Pin,
  PinOff,
  Eye,
  EyeOff,
  Tag,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'
import { EventPhotoViewerModal } from '@/features/events'
import { GenderQuota } from '@/features/events/components/GenderQuota'
import {
  formatEventQuota,
  formatEventQuotaBase,
  getGenderQuota,
} from '@/features/events/utils/eventQuota'
import type { FanpageFeedPost } from '../types/fanpageAdmin.types'

function getPreviewDescription(text: string, maxChars = 160) {
  if (!text) return { isLong: false, previewText: '' }

  const lines = text.split('\n')
  const hasManyLines = lines.length > 2

  let baseText = text
  if (hasManyLines) {
    baseText = lines.slice(0, 2).join('\n')
  }

  if (baseText.length > maxChars) {
    const cut = baseText.slice(0, maxChars)
    const lastSpace = cut.lastIndexOf(' ')
    const trimmed = (lastSpace > 60 ? cut.slice(0, lastSpace) : cut).trimEnd()
    return { isLong: true, previewText: trimmed }
  }

  if (hasManyLines || text.length > baseText.length) {
    return { isLong: true, previewText: baseText.trimEnd() }
  }

  return { isLong: false, previewText: text }
}

interface FanpageEventFeedCardProps {
  post: FanpageFeedPost
  onViewAnalytics?: (post: FanpageFeedPost) => void
  onEdit?: (post: FanpageFeedPost) => void
  onTogglePin?: (post: FanpageFeedPost, isPinned: boolean) => void
  onToggleHide?: (post: FanpageFeedPost, isHidden: boolean) => void
}

export const FanpageEventFeedCard: React.FC<FanpageEventFeedCardProps> = ({
  post,
  onViewAnalytics,
  onEdit,
  onTogglePin,
  onToggleHide,
}) => {
  const displayBannerUrl = post.bannerUrl || post.authorAvatarUrl || ''
  const [isExpanded, setIsExpanded] = useState(false)
  const [isPhotoViewerOpen, setIsPhotoViewerOpen] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [copiedShare, setCopiedShare] = useState(false)
  const [isPinned, setIsPinned] = useState(Boolean(post.isPinned))
  const [isHidden, setIsHidden] = useState(Boolean(post.isHidden))
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false)
      }
    }
    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showMenu])

  const handleTogglePin = () => {
    const next = !isPinned
    setIsPinned(next)
    onTogglePin?.(post, next)
  }

  const handleToggleHide = () => {
    const next = !isHidden
    setIsHidden(next)
    onToggleHide?.(post, next)
  }

  const { isLong, previewText } = useMemo(
    () => getPreviewDescription(post.summary || '', 160),
    [post.summary]
  )

  const benefitLines = useEventBenefitLines(
    post.pointsReward,
    post.criteriaId,
    post.criteriaName,
    post.eventPoints
  )

  const closeInfo = useRegistrationDeadline(post.dateClose, post.status)

  const eventId = post.eventId || post.id.replace('post-', '')
  const locationDisplay = post.location || 'Khu II, Đại học Cần Thơ'

  const handleShare = () => {
    const shareUrl = `${window.location.origin}/events/${eventId}`
    navigator.clipboard?.writeText(shareUrl)
    setCopiedShare(true)
    setTimeout(() => setCopiedShare(false), 2500)
  }

  const quotaDisplay = formatEventQuota(post)
  const quotaBase = formatEventQuotaBase(post)
  const hasGenderQuota = Boolean(getGenderQuota(post))

  // Format date time helper matching student card: "29/09/2026 · 19:30"
  const formatDisplayDateTime = (startStr?: string, endStr?: string): string => {
    if (!startStr) return 'Đang cập nhật'
    const startDate = new Date(startStr)
    if (isNaN(startDate.getTime())) return startStr

    const pad = (n: number) => String(n).padStart(2, '0')
    const dateFormatted = `${pad(startDate.getDate())}/${pad(startDate.getMonth() + 1)}/${startDate.getFullYear()}`
    const startTimeFormatted = `${pad(startDate.getHours())}:${pad(startDate.getMinutes())}`

    if (endStr && endStr !== startStr) {
      const endDate = new Date(endStr)
      if (!isNaN(endDate.getTime())) {
        const endTimeFormatted = `${pad(endDate.getHours())}:${pad(endDate.getMinutes())}`
        return `${dateFormatted} · ${startTimeFormatted} - ${endTimeFormatted}`
      }
    }
    return `${dateFormatted} · ${startTimeFormatted}`
  }

  return (
    <article
      className={cn(
        'w-full max-w-[680px] mx-auto rounded-xl bg-white dark:bg-card shadow-[0px_1px_2px_0px_rgba(0,0,0,0.1),0px_2px_4px_0px_rgba(0,0,0,0.1)] dark:border dark:border-border/60 text-left pt-2.5 pb-[12px] px-0 flex flex-col gap-3 relative transition-opacity duration-200',
        isHidden && 'opacity-75 hover:opacity-100'
      )}
    >
      {/* Pinned Banner */}
      {isPinned && (
        <div className="flex items-center gap-1.5 px-3.5 py-1.5 -mt-2.5 bg-blue-50/80 dark:bg-blue-950/40 border-b border-blue-100 dark:border-blue-900/50 text-blue-700 dark:text-blue-300 text-xs font-semibold rounded-t-xl">
          <Pin className="h-3.5 w-3.5 fill-blue-700 dark:fill-blue-300 rotate-45 shrink-0" />
          <span>Bài viết đã ghim</span>
        </div>
      )}
      {/* Hidden Banner */}
      {isHidden && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-1.5 -mt-2.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-300 text-xs font-medium rounded-t-xl">
          <div className="flex items-center gap-1.5">
            <EyeOff className="h-3.5 w-3.5 shrink-0" />
            <span>Bài viết đang bị ẩn (chỉ quản trị viên mới nhìn thấy)</span>
          </div>
          <button
            type="button"
            onClick={handleToggleHide}
            className="text-primary hover:underline font-semibold cursor-pointer shrink-0"
          >
            Hiện lại bài viết
          </button>
        </div>
      )}
      {/* 1. Header: Fanpage Info & Admin More Actions */}
      <div className="flex items-center justify-between gap-3 px-3 py-1 h-12">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {post.authorAvatarUrl ? (
            <img
              src={post.authorAvatarUrl}
              alt={post.authorName}
              className="h-10 w-10 rounded-full object-cover shrink-0 border border-border/40"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1B4B8A] text-white font-bold text-sm shrink-0">
              <FanpageIcon className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
          <div className="flex flex-col gap-0.5 min-w-0 flex-1">
            <div className="flex items-center gap-1 min-w-0">
              <Tooltip content={post.authorName}>
                <span className="font-medium text-sm leading-5 text-foreground truncate">
                  {post.authorName}
                </span>
              </Tooltip>
              <VerifiedBadge className="h-4 w-4 shrink-0" />
            </div>
            <span className="text-xs font-medium leading-4 text-[#4B5563] dark:text-muted-foreground">
              {post.timeAgo || 'Vừa xong'}
            </span>
          </div>
        </div>

        {/* More Actions Menu */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setShowMenu(!showMenu)}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
            aria-label="Thao tác sự kiện"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>

          {showMenu && (
            <div className="absolute right-0 mt-1 w-48 rounded-xl border border-border bg-white dark:bg-card shadow-lg p-1.5 z-30 space-y-0.5 text-xs animate-in fade-in zoom-in-95">
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false)
                  onEdit?.(post)
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-muted text-foreground flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Chỉnh sửa</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false)
                  handleTogglePin()
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-muted text-foreground flex items-center gap-2 cursor-pointer transition-colors"
              >
                {isPinned ? (
                  <>
                    <PinOff className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Bỏ ghim bài viết</span>
                  </>
                ) : (
                  <>
                    <Pin className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Ghim bài viết</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false)
                  handleToggleHide()
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-muted text-foreground flex items-center gap-2 cursor-pointer transition-colors"
              >
                {isHidden ? (
                  <>
                    <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Hiện bài viết</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Ẩn bài viết</span>
                  </>
                )}
              </button>
              <div className="border-t border-border/60 my-1" />
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false)
                  onViewAnalytics?.(post)
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-muted text-foreground flex items-center gap-2 cursor-pointer transition-colors"
              >
                <BarChart3 className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Xem số liệu thống kê</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false)
                  handleShare()
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-muted text-foreground flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Share2 className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Sao chép liên kết</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. Title & Description (Max 2 lines, inline expandable like student card) */}
      <div className="px-3 py-0 flex flex-col gap-1.5">
        {!displayBannerUrl && post.eventTypeName && (
          <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold select-none">
            <Tag className="h-3 w-3" />
            <span>{post.eventTypeName}</span>
          </div>
        )}
        <h2 className="font-k2d font-semibold text-base leading-snug text-foreground line-clamp-3">
          {post.title}
        </h2>

        {post.summary && (
          <div className="text-sm font-normal text-[#374151] dark:text-muted-foreground leading-[22px]">
            {isExpanded ? (
              <div className="whitespace-pre-line text-sm leading-[22px]">
                <span>{post.summary}</span>{' '}
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="font-medium text-[#1B4B8A] dark:text-blue-400 hover:underline cursor-pointer inline ml-1.5"
                >
                  Thu gọn
                </button>
              </div>
            ) : isLong ? (
              <div className="whitespace-pre-line text-sm leading-[22px]">
                <span>{previewText}...</span>{' '}
                <button
                  type="button"
                  onClick={() => setIsExpanded(true)}
                  className="font-medium text-[#1B4B8A] dark:text-blue-400 hover:underline cursor-pointer inline"
                >
                  Xem thêm
                </button>
              </div>
            ) : (
              <div className="whitespace-pre-line text-sm leading-[22px]">
                <span>{post.summary}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Event Poster / Media with Ambient Blurred Background & Compact Information Badge */}
      {displayBannerUrl && (
        <div className="relative w-full min-h-[220px] sm:min-h-[380px] max-h-[620px] flex items-center justify-center overflow-hidden bg-slate-900 select-none">
          <PosterBackdrop src={displayBannerUrl} />

          {/* Top-Left Badge: Event Type */}
          {post.eventTypeName && (
            <div className="hidden sm:inline-flex absolute top-3 left-3 z-10 items-center gap-1.5 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white shadow-md text-xs font-semibold tracking-wide pointer-events-none select-none">
              <Tag className="h-3 w-3 text-white/90" />
              <span>{post.eventTypeName}</span>
            </div>
          )}

          {/* Foreground Sharp Poster Image with true proportions - Click to open Photo Viewer Lightbox */}
          <Tooltip content="Nhấn vào hình ảnh để phóng to và xem rõ chi tiết">
            <button
              type="button"
              onClick={() => setIsPhotoViewerOpen(true)}
              className="relative z-1 max-h-[580px] w-auto max-w-full flex items-center justify-center cursor-pointer"
            >
              <img
                src={displayBannerUrl}
                alt={post.title}
                className="max-h-[580px] w-auto max-w-full object-contain rounded-sm shadow-md"
                loading="lazy"
              />
            </button>
          </Tooltip>

          {/* Frosted Glass Info Badge - Bottom Right over poster */}
          <div className="absolute bottom-2.5 right-2.5 z-10 max-w-[85%] sm:max-w-[300px] bg-black/70 backdrop-blur-md border border-white/20 rounded-lg px-2.5 py-2 text-white shadow-lg flex flex-col gap-1.5 text-[11px] leading-tight select-none pointer-events-auto">
            {/* Date & Time */}
            <div className="flex items-center gap-2 min-w-0">
              <CalendarIcon className="h-3.5 w-3.5 text-white shrink-0 stroke-[2.2]" />
              <span className="truncate font-medium text-white/85">
                {formatDisplayDateTime(post.startTime, post.endTime)}
              </span>
            </div>

            {/* Location */}
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="h-3.5 w-3.5 text-white shrink-0 stroke-[2.2]" />
              <Tooltip content={locationDisplay}>
                <span className="truncate font-medium text-white/85">{locationDisplay}</span>
              </Tooltip>
            </div>

            {/* Benefits */}
            {benefitLines.length > 0 && (
              <div className="flex items-start gap-2 min-w-0">
                <Gift className="h-3.5 w-3.5 text-white shrink-0 stroke-[2.2] mt-0.5" />
                <div className="flex flex-col gap-0.5 min-w-0">
                  {benefitLines.map((benefit, i) => (
                    <TextTooltip
                      key={i}
                      className="truncate font-medium text-white/85"
                      label={benefit.label}
                      content={benefit.title}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Quota */}
            <div className="flex items-center gap-2 min-w-0">
              <Users className="h-3.5 w-3.5 text-white shrink-0 stroke-[2.2]" />
              {hasGenderQuota ? (
                <Tooltip content={quotaDisplay}>
                  <span className="inline-flex items-center">
                    <GenderQuota
                      source={post}
                      variant="onDark"
                      className="font-medium text-white/85"
                    />
                  </span>
                </Tooltip>
              ) : (
                <Tooltip content={quotaDisplay}>
                  <span className="truncate font-medium text-white/85">{quotaBase}</span>
                </Tooltip>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fallback metadata if event has NO poster/banner */}
      {!displayBannerUrl && (
        <div className="px-3 py-1">
          <div className="border-t border-[#E5E7EB] dark:border-border/60 pt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarIcon className="h-3.5 w-3.5 text-[#0070A5] dark:text-blue-400 shrink-0" />
              <span className="truncate text-foreground font-medium">
                {formatDisplayDateTime(post.startTime, post.endTime)}
              </span>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="h-3.5 w-3.5 text-[#0070A5] dark:text-blue-400 shrink-0" />
              <Tooltip content={locationDisplay}>
                <span className="truncate text-foreground font-medium">{locationDisplay}</span>
              </Tooltip>
            </div>
            {benefitLines.length > 0 && (
              <div className="flex items-center gap-2 min-w-0">
                <Gift className="h-3.5 w-3.5 text-[#0070A5] dark:text-blue-400 shrink-0" />
                <div className="flex flex-col gap-0.5 min-w-0">
                  {benefitLines.map((benefit, i) => (
                    <TextTooltip
                      key={i}
                      className="truncate text-muted-foreground"
                      label={benefit.label}
                      content={benefit.title}
                    />
                  ))}
                </div>
              </div>
            )}
            <div className="flex items-center gap-2 min-w-0">
              <Users className="h-3.5 w-3.5 text-[#0070A5] dark:text-blue-400 shrink-0" />
              {hasGenderQuota ? (
                <Tooltip content={quotaDisplay}>
                  <span className="inline-flex items-center">
                    <GenderQuota source={post} className="font-medium text-muted-foreground" />
                  </span>
                </Tooltip>
              ) : (
                <Tooltip content={quotaDisplay}>
                  <span className="truncate text-muted-foreground font-medium">{quotaBase}</span>
                </Tooltip>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. Footer Actions: NO Like button ("bỏ thích"), Keep Comment, Share, and View Analytics ("giữ lại xem số liệu") */}
      <div className="px-3 pt-0 pb-0 flex flex-wrap items-center justify-between gap-2">
        {/* Left: Comment & Share */}
        <div className="flex items-center gap-4">
          <Tooltip content="Bình luận">
            <button
              type="button"
              onClick={() => {
                if (displayBannerUrl) {
                  setIsPhotoViewerOpen(true)
                }
              }}
              className="flex items-center justify-center text-[#6B7280] hover:text-foreground transition-colors cursor-pointer"
              aria-label="Bình luận"
            >
              <MessageSquare className="h-6 w-6" />
            </button>
          </Tooltip>
          <Tooltip content="Chia sẻ">
            <button
              type="button"
              onClick={handleShare}
              className="flex items-center justify-center text-[#6B7280] hover:text-foreground transition-colors cursor-pointer"
              aria-label="Chia sẻ"
            >
              {copiedShare ? (
                <Check className="h-6 w-6 text-emerald-600" />
              ) : (
                <Share2 className="h-6 w-6" />
              )}
            </button>
          </Tooltip>
        </div>

        {/* Right: Close Info + "Xem số liệu" */}
        <div className="flex items-center gap-2.5">
          <RegistrationDeadline info={closeInfo} isAdmin />

          <Tooltip content="Xem số liệu thống kê sự kiện">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onViewAnalytics?.(post)}
              className="gap-1.5 font-medium text-muted-foreground hover:text-foreground"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Xem số liệu</span>
            </Button>
          </Tooltip>
        </div>
      </div>

      {/* Lightbox xem ảnh to rõ chuẩn Facebook với thông tin quan trọng đặt dưới phần bình luận */}
      {displayBannerUrl && (
        <EventPhotoViewerModal
          isOpen={isPhotoViewerOpen}
          onClose={() => setIsPhotoViewerOpen(false)}
          event={{
            id: post.id,
            eventId: post.eventId || post.id.replace('post-', ''),
            title: post.title,
            description: post.summary,
            bannerUrl: displayBannerUrl,
            startTime: post.startTime,
            endTime: post.endTime,
            location: post.location,
            pointsReward: benefitLines.map((benefit) => benefit.title).join(' · '),
            benefitLines,
            status: post.status,
            dateClose: post.dateClose,
            capacity: post.capacity,
            registeredCount: post.registeredCount,
            registeredMaleCount: post.registeredMaleCount,
            registeredFemaleCount: post.registeredFemaleCount,
            genderConstraint: post.genderConstraint,
            maleQuantity: post.maleQuantity,
            femaleQuantity: post.femaleQuantity,
            quotaText: post.quotaText,
            organizerName: post.authorName,
            organizerAvatarUrl: post.authorAvatarUrl,
            timeAgo: post.timeAgo,
            isFollowed: true,
          }}
        />
      )}
    </article>
  )
}
