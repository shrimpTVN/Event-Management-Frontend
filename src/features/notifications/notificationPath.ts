import type { NotificationItem } from './types/notification.types'

export interface NotificationPathOptions {
  context?: 'personal' | 'fanpage-admin'
  fanpageId?: string | number | null
  isStaffOnly?: boolean
}

const ADMIN_ROUTE_PREFIXES = [
  '/fanpage/workspace',
  '/fanpage/admin',
  '/fanpage/manage',
  '/admin/fanpage',
  '/staff/fanpages',
]

export function notificationPath(
  item: NotificationItem,
  options: NotificationPathOptions = {}
): string | null {
  const rawUrl = item.url?.trim() || ''
  const type = item.type?.trim().toUpperCase() || ''
  const numericId = /^\d+$/.test(rawUrl) ? rawUrl : null
  const fanpageIdFromUrl = rawUrl.match(/^\/fanpages?\/(\d+)(?=[/?#]|$)/)?.[1] || null
  const eventIdFromUrl = rawUrl.match(/^\/events\/(\d+)(?=[/?#]|$)/)?.[1] || null
  const resolvedFanpageId =
    (item.fanpageId != null ? String(item.fanpageId) : null) ||
    fanpageIdFromUrl ||
    (options.fanpageId != null ? String(options.fanpageId) : null)
  const isAdminContext = options.context === 'fanpage-admin' || Boolean(options.isStaffOnly)

  if (isAdminContext) {
    if (ADMIN_ROUTE_PREFIXES.some((prefix) => rawUrl.startsWith(prefix))) {
      return rawUrl
    }

    if (
      type === 'FANPAGE_INVITATION_ACCEPTED' ||
      type === 'FANPAGE_INVITATION_REJECTED' ||
      type === 'FANPAGE_MEMBER_INVITED' ||
      type === 'FANPAGE_ADMIN_APPOINTED'
    ) {
      const target = numericId || resolvedFanpageId
      return target ? `/fanpage/workspace?fanpageId=${target}&tab=members` : '/staff/fanpages'
    }

    if (type === 'FANPAGE_APPROVED') {
      const target = numericId || resolvedFanpageId
      return target ? `/fanpage/workspace?fanpageId=${target}` : '/staff/fanpages'
    }

    if (type === 'FANPAGE_REJECTED') {
      return '/staff/fanpages'
    }

    if (type === 'EVENT_CREATED' || type === 'EVENT_CHECKOUT_AWARDED') {
      const targetEventId = numericId || eventIdFromUrl
      if (resolvedFanpageId && targetEventId) {
        return `/fanpage/workspace?fanpageId=${resolvedFanpageId}&tab=event-detail&eventId=${targetEventId}`
      }
      if (resolvedFanpageId) {
        return `/fanpage/workspace?fanpageId=${resolvedFanpageId}&tab=events`
      }
      return '/staff/fanpages'
    }

    if (type === 'EVENT_ABSENCE_ALERT') {
      return resolvedFanpageId
        ? `/fanpage/workspace?fanpageId=${resolvedFanpageId}&tab=overview`
        : '/staff/fanpages'
    }

    if (rawUrl) {
      if (eventIdFromUrl && resolvedFanpageId) {
        return `/fanpage/workspace?fanpageId=${resolvedFanpageId}&tab=event-detail&eventId=${eventIdFromUrl}`
      }
      if (numericId || resolvedFanpageId) {
        return `/fanpage/workspace?fanpageId=${numericId || resolvedFanpageId}`
      }
      return '/staff/fanpages'
    }

    return null
  }

  // Personal / Student context
  if (rawUrl.startsWith('/')) {
    return rawUrl.replace(/^\/fanpages\/(\d+)(?=[/?#]|$)/, '/fanpage/$1')
  }

  if (numericId) {
    switch (type) {
      case 'EVENT_CREATED':
      case 'EVENT_CHECKOUT_AWARDED':
        return `/events/${numericId}`
      case 'EVENT_ABSENCE_ALERT':
      case 'FANPAGE_MEMBER_INVITED':
        return `/fanpage/${numericId}`
      case 'FANPAGE_APPROVED':
      case 'FANPAGE_ADMIN_APPOINTED':
        return `/fanpage/workspace?fanpageId=${numericId}`
      case 'FANPAGE_INVITATION_ACCEPTED':
      case 'FANPAGE_INVITATION_REJECTED':
        return `/fanpage/workspace?fanpageId=${numericId}&tab=members`
      case 'FANPAGE_REJECTED':
        return '/staff/fanpages'
      default: {
        const text = `${item.title || ''} ${item.message || ''}`
        const isEvent =
          /\b(event|sự kiện|checkout|điểm danh|điểm rèn luyện)\b/i.test(text) ||
          text.toLowerCase().includes('sự kiện') ||
          text.toLowerCase().includes('event')
        return isEvent ? `/events/${numericId}` : `/fanpage/${numericId}`
      }
    }
  }

  if (rawUrl) {
    return /^https?:\/\//i.test(rawUrl) ? rawUrl : `/${rawUrl}`
  }

  // Fallback when Backend provides no url
  switch (type) {
    case 'EVENT_CHECKOUT_AWARDED':
      return '/training-points'
    case 'EVENT_ABSENCE_ALERT':
      return '/history'
    case 'FANPAGE_APPROVED':
    case 'FANPAGE_ADMIN_APPOINTED':
      return resolvedFanpageId ? `/fanpage/workspace?fanpageId=${resolvedFanpageId}` : '/staff/fanpages'
    case 'FANPAGE_INVITATION_ACCEPTED':
    case 'FANPAGE_INVITATION_REJECTED':
      return resolvedFanpageId
        ? `/fanpage/workspace?fanpageId=${resolvedFanpageId}&tab=members`
        : '/staff/fanpages'
    case 'FANPAGE_MEMBER_INVITED':
      return resolvedFanpageId ? `/fanpage/${resolvedFanpageId}` : null
    case 'FANPAGE_REJECTED':
      return '/staff/fanpages'
    case 'EVENT_CREATED':
      return resolvedFanpageId ? `/fanpage/${resolvedFanpageId}` : '/'
    default: {
      const text = `${item.title || ''} ${item.message || ''}`.toLowerCase()
      if (/điểm rèn luyện|đrl/.test(text)) return '/training-points'
      if (/sv5t|sinh viên 5 tốt/.test(text)) return '/sv5t'
      if (/vắng mặt|điểm danh/.test(text)) return '/history'
      return resolvedFanpageId ? `/fanpage/${resolvedFanpageId}` : null
    }
  }
}

export function normalizeNotification(item: NotificationItem): NotificationItem {
  return {
    ...item,
    title: item.title || (item.type === 'EVENT_ABSENCE_ALERT' ? 'Nhắc nhở vắng mặt' : 'Thông báo'),
    ...(item.url ? { url: notificationPath(item) } : {}),
  }
}
