import { Building2 as FanpageIcon } from 'lucide-react'
import { Tooltip } from '@/components/ui/tooltip'
import React, { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Calendar,
  MapPin,
  Gift,
  Users,
  MessageCircle,
  Share2,
  Bookmark,
  Tag,
  Clock,
} from 'lucide-react'
import type { FanpagePublicEventPost } from '../types/fanpage.types'
import { RegisterButton, EventPhotoViewerModal } from '@/features/events'
import { GenderQuota } from '@/features/events/components/GenderQuota'
import { formatEventQuotaBase, getGenderQuota } from '@/features/events/utils/eventQuota'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'

interface FanpageEventFeedCardProps {
  post: FanpagePublicEventPost
  onShare?: (post: FanpagePublicEventPost) => void
  onToggleSave?: (post: FanpagePublicEventPost) => void
}

export const FanpageEventFeedCard: React.FC<FanpageEventFeedCardProps> = ({
  post,
  onShare,
  onToggleSave,
}) => {
  const [isExpanded, setIsExpanded] = useState(false)
  const [isPhotoViewerOpen, setIsPhotoViewerOpen] = useState(false)
  const [isFollowing, setIsFollowing] = useState(post.isFollowingAuthor || false)
  const [isSaved, setIsSaved] = useState(post.isSaved || false)
  const quotaBase = formatEventQuotaBase({ ...post, quotaText: post.capacityText })
  const hasGenderQuota = Boolean(getGenderQuota(post))

  const closeInfo = useMemo(() => {
    const rawDate = post.dateClose
    if (!rawDate) return null
    const closeDate = new Date(rawDate)
    if (isNaN(closeDate.getTime())) return null

    const now = new Date()
    const nowMs = now.getTime()
    const closeMs = closeDate.getTime()
    const isClosed = nowMs > closeMs || post.status === 'CLOSED'

    const pad = (n: number) => String(n).padStart(2, '0')
    const hours = pad(closeDate.getHours())
    const mins = pad(closeDate.getMinutes())
    const day = pad(closeDate.getDate())
    const month = pad(closeDate.getMonth() + 1)
    const year = closeDate.getFullYear()

    const hasTime = !(hours === '00' && mins === '00')
    const timeFormatted = `${hours}:${mins}`
    const fullDateFormatted = `${day}/${month}/${year}`
    const shortDateFormatted = `${day}/${month}`

    const isCurrentYear = year === now.getFullYear()
    const datePart = isCurrentYear ? shortDateFormatted : fullDateFormatted
    const timeText = hasTime ? `${timeFormatted} · ${datePart}` : datePart
    const fullText = hasTime ? `${timeFormatted} ngày ${fullDateFormatted}` : fullDateFormatted

    return {
      isClosed,
      timeText,
      fullText,
    }
  }, [post.dateClose, post.status])

  const handleToggleFollow = () => {
    setIsFollowing((prev) => !prev)
  }

  const handleToggleSave = () => {
    setIsSaved((prev) => !prev)
    onToggleSave?.(post)
  }

  return (
    <article className="w-full bg-white dark:bg-card border border-border/80 rounded-xl shadow-[0px_1px_2px_0px_rgba(0,0,0,0.1),0px_2px_4px_0px_rgba(0,0,0,0.1)] text-left pt-2.5 pb-4 px-0 flex flex-col gap-2 relative">
      {/* 1. Post Header: Fanpage info + Follow pill */}
      <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {post.authorAvatarUrl ? (
            <img
              src={post.authorAvatarUrl}
              alt={post.authorName}
              className="h-10 w-10 rounded-full object-cover border border-border/80 shrink-0"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1B4B8A] text-white font-bold text-sm shrink-0 border border-border/80">
              <FanpageIcon className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1 min-w-0">
              <h4 className="font-semibold text-sm text-foreground line-clamp-1 hover:text-primary transition-colors cursor-pointer">
                {post.authorName}
              </h4>
              <VerifiedBadge className="h-4 w-4 shrink-0" />
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">{post.timeAgo}</div>
          </div>
        </div>

        {/* Follow tag button */}
        <button
          type="button"
          onClick={handleToggleFollow}
          className={`shrink-0 text-xs font-medium px-3 py-1 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
            isFollowing
              ? 'bg-muted text-muted-foreground'
              : 'bg-[#EFF5FC] hover:bg-blue-100 text-[#065C85] dark:bg-blue-950/50 dark:text-blue-300'
          }`}
        >
          {isFollowing ? 'Đang theo dõi' : 'Theo dõi'}
        </button>
      </div>

      {/* 2. Event Content: Title + Description */}
      <div className="px-4 sm:px-5 pb-3 space-y-2">
        {!post.bannerUrl && post.eventTypeName && (
          <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold select-none">
            <Tag className="h-3 w-3" />
            <span>{post.eventTypeName}</span>
          </div>
        )}
        <h3 className="font-k2d font-semibold text-base leading-snug text-foreground hover:text-primary transition-colors line-clamp-3">
          <Link to={`/events/${post.eventId}`}>{post.title}</Link>
        </h3>

        <div className="text-xs sm:text-sm leading-relaxed text-[#374151] dark:text-muted-foreground">
          <span>{isExpanded ? post.description : `${post.description.slice(0, 140)}...`}</span>
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="font-medium text-foreground hover:text-primary hover:underline ml-1 cursor-pointer"
          >
            {isExpanded ? 'Thu gọn' : 'Xem Thêm'}
          </button>
        </div>
      </div>

      {/* 3. Banner Image - Click to open Photo Viewer Lightbox */}
      <div className="relative w-full overflow-hidden bg-slate-100 dark:bg-muted/40 border-y border-border/50">
        {post.eventTypeName && (
          <div className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white shadow-md text-xs font-semibold tracking-wide pointer-events-none select-none">
            <Tag className="h-3 w-3 text-white/90" />
            <span>{post.eventTypeName}</span>
          </div>
        )}
        <Tooltip content="Nhấn vào hình ảnh để phóng to và xem rõ chi tiết">
          <button
            type="button"
            onClick={() => setIsPhotoViewerOpen(true)}
            className="w-full flex items-center justify-center cursor-pointer"
          >
            <img
              src={post.bannerUrl}
              alt={post.title}
              className="w-full h-auto max-h-[420px] object-cover"
            />
          </button>
        </Tooltip>
      </div>

      {/* 4. Important Information (4 detail rows) */}
      <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-white dark:bg-card border-b border-border/60">
        {/* Ngày tổ chức */}
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0070A5] dark:text-blue-400 shrink-0 mt-0.5">
            <Calendar className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-muted-foreground leading-tight">Ngày tổ chức</div>
            <div className="text-xs sm:text-sm font-medium text-foreground mt-0.5">
              {post.dateHappen}
            </div>
          </div>
        </div>

        {/* Địa điểm */}
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0070A5] dark:text-blue-400 shrink-0 mt-0.5">
            <MapPin className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-muted-foreground leading-tight">Địa điểm</div>
            <Tooltip
              content={
                typeof post.location === 'object' && post.location !== null
                  ? (post.location as any).address ||
                    (post.location as any).city ||
                    'Đại học Cần Thơ'
                  : String(post.location || 'Đại học Cần Thơ')
              }
            >
              <div className="text-xs sm:text-sm font-medium text-foreground mt-0.5 line-clamp-1">
                {typeof post.location === 'object' && post.location !== null
                  ? (post.location as any).address ||
                    (post.location as any).city ||
                    'Đại học Cần Thơ'
                  : String(post.location || 'Đại học Cần Thơ')}
              </div>
            </Tooltip>
          </div>
        </div>

        {/* Quyền lợi */}
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0070A5] dark:text-blue-400 shrink-0 mt-0.5">
            <Gift className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-muted-foreground leading-tight">Quyền lợi</div>
            <Tooltip content={post.benefits}>
              <div className="text-xs sm:text-sm font-medium text-foreground mt-0.5 line-clamp-1">
                {post.benefits}
              </div>
            </Tooltip>
          </div>
        </div>

        {/* Số lượng */}
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0070A5] dark:text-blue-400 shrink-0 mt-0.5">
            <Users className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-muted-foreground leading-tight">Số lượng</div>
            <div className="text-xs sm:text-sm font-medium text-foreground mt-0.5 flex flex-wrap items-center gap-x-2">
              {hasGenderQuota ? <GenderQuota source={post} /> : <span>{quotaBase}</span>}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Action Footer */}
      <div className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 bg-white dark:bg-card">
        {/* Left: Comments & Share */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              if (post.bannerUrl) {
                setIsPhotoViewerOpen(true)
              }
            }}
            className="flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{post.commentsCount}</span>
          </button>

          <button
            type="button"
            onClick={() => onShare?.(post)}
            className="flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
            {post.sharesCount ? <span>{post.sharesCount}</span> : null}
          </button>
        </div>

        {/* Right: Close Info + Bookmark + Register Button */}
        <div className="flex items-center gap-2.5">
          {closeInfo && (
            <Tooltip content={`Hạn đóng đăng ký: ${closeInfo.fullText}`}>
              <div className="flex flex-col items-end justify-center text-right leading-tight select-none pr-0.5">
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground font-medium">
                  <Clock className="h-3 w-3 text-muted-foreground/80 shrink-0" />
                  <span>{closeInfo.isClosed ? 'Đã đóng đơn' : 'Đóng đơn'}</span>
                </span>
                <span
                  className={`text-xs font-semibold ${
                    closeInfo.isClosed ? 'text-muted-foreground/80 line-through' : 'text-foreground'
                  }`}
                >
                  {closeInfo.timeText}
                </span>
              </div>
            </Tooltip>
          )}

          <Tooltip content={isSaved ? 'Đã lưu (nhấn để bỏ lưu)' : 'Lưu sự kiện'}>
            <button
              type="button"
              onClick={handleToggleSave}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-500 hover:text-amber-600'
                  : 'border-border/80 text-muted-foreground hover:text-amber-500 hover:bg-muted/60'
              }`}
            >
              <Bookmark
                className={`h-4 w-4 transition-all ${isSaved ? 'fill-amber-500 text-amber-500' : ''}`}
              />
            </button>
          </Tooltip>

          <RegisterButton
            eventId={post.eventId}
            eventTitle={post.title}
            dateClose={post.dateClose}
            isRegistered={Boolean(post.isFollowingAuthor && false)}
            disabled={!post.canRegister || closeInfo?.isClosed}
            disabledReason={closeInfo?.isClosed ? 'closed' : 'unavailable'}
            className="min-w-[120px] whitespace-nowrap"
          />
        </div>
      </div>

      {/* Lightbox xem ảnh to rõ chuẩn Facebook với thông tin quan trọng đặt dưới phần bình luận */}
      {post.bannerUrl && (
        <EventPhotoViewerModal
          isOpen={isPhotoViewerOpen}
          onClose={() => setIsPhotoViewerOpen(false)}
          event={{
            id: post.id,
            eventId: post.eventId,
            title: post.title,
            description: post.description,
            bannerUrl: post.bannerUrl,
            formattedDateTime: post.dateHappen,
            location: post.location,
            pointsReward: post.benefits,
            capacity: post.capacity,
            registeredCount: post.registeredCount,
            registeredMaleCount: post.registeredMaleCount,
            registeredFemaleCount: post.registeredFemaleCount,
            genderConstraint: post.genderConstraint,
            maleQuantity: post.maleQuantity,
            femaleQuantity: post.femaleQuantity,
            quotaText: post.capacityText,
            organizerName: post.authorName,
            organizerAvatarUrl: post.authorAvatarUrl,
            timeAgo: post.timeAgo,
            isFollowed: isFollowing,
            isSaved,
            commentsCount: post.commentsCount,
            sharesCount: post.sharesCount,
          }}
          onToggleSave={() => onToggleSave?.(post)}
        />
      )}
    </article>
  )
}
