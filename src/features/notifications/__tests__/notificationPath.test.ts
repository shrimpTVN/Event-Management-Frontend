import { describe, expect, it } from 'vitest'
import { normalizeNotification, notificationPath } from '../notificationPath'
import type { NotificationItem } from '../types/notification.types'

const base = {
  id: 1,
  title: 'Thông báo',
  message: '',
  status: 'UNREAD' as const,
  createdAt: '2026-11-29T10:00:00Z',
}

describe('notificationPath', () => {
  it('routes real BE EVENT_CREATED and EVENT_CHECKOUT_AWARDED with bare numeric url and English message to /events/:id', () => {
    const created: NotificationItem = {
      ...base,
      type: 'EVENT_CREATED',
      title: '',
      message: 'A new event has been created for the fanpage you are following: "Workshop AI".',
      url: '42',
    }
    const normalizedCreated = normalizeNotification(created)
    expect(normalizedCreated.url).toBe('/events/42')
    expect(notificationPath(normalizedCreated)).toBe('/events/42')

    const awarded: NotificationItem = {
      ...base,
      type: 'EVENT_CHECKOUT_AWARDED',
      title: '',
      message: 'You have been awarded for your checkout in the event "Workshop AI".',
      url: '99',
    }
    expect(normalizeNotification(awarded).url).toBe('/events/99')
    expect(notificationPath(awarded)).toBe('/events/99')
  })

  it('routes FANPAGE_APPROVED and FANPAGE_ADMIN_APPOINTED with bare numeric url to fanpage workspace', () => {
    expect(notificationPath({ ...base, type: 'FANPAGE_APPROVED', url: '5' })).toBe(
      '/fanpage/workspace?fanpageId=5'
    )
    expect(notificationPath({ ...base, type: 'FANPAGE_ADMIN_APPOINTED', url: '5' })).toBe(
      '/fanpage/workspace?fanpageId=5'
    )
  })

  it('routes FANPAGE_MEMBER_INVITED appropriately for personal vs fanpage-admin/staff-only contexts', () => {
    const invited: NotificationItem = {
      ...base,
      type: 'FANPAGE_MEMBER_INVITED',
      message: 'Minh Anh invited you to join "CLB Tin học".',
      url: '5',
      fanpageId: 5,
    }
    expect(normalizeNotification(invited).url).toBe('/fanpage/5')
    expect(notificationPath(invited)).toBe('/fanpage/5')
    expect(notificationPath(invited, { context: 'fanpage-admin', fanpageId: 5 })).toBe(
      '/fanpage/workspace?fanpageId=5&tab=members'
    )
    expect(notificationPath(invited, { isStaffOnly: true })).toBe(
      '/fanpage/workspace?fanpageId=5&tab=members'
    )
  })

  it('routes FANPAGE_INVITATION_ACCEPTED and REJECTED to workspace members tab even after normalizeNotification', () => {
    const accepted = normalizeNotification({
      ...base,
      type: 'FANPAGE_INVITATION_ACCEPTED',
      message: 'Tài Lộc accepted the invitation to join fanpage',
      url: '5',
      fanpageId: 5,
    })
    expect(accepted.url).toBe('/fanpage/workspace?fanpageId=5&tab=members')
    expect(notificationPath(accepted, { context: 'fanpage-admin', fanpageId: 5 })).toBe(
      '/fanpage/workspace?fanpageId=5&tab=members'
    )
  })

  it('routes EVENT_ABSENCE_ALERT for student vs fanpage-admin contexts and preserves legacy assertions', () => {
    expect(notificationPath({ ...base, type: 'EVENT_ABSENCE_ALERT', url: '/fanpages/7' })).toBe(
      '/fanpage/7'
    )
    expect(notificationPath({ ...base, type: 'EVENT_ABSENCE_ALERT', url: '7' })).toBe('/fanpage/7')
    expect(notificationPath({ ...base, type: 'EVENT_ABSENCE_ALERT', url: null })).toBe('/history')
    expect(
      notificationPath(
        { ...base, type: 'EVENT_ABSENCE_ALERT', url: '/fanpages/7', fanpageId: 7 },
        { context: 'fanpage-admin', fanpageId: 7 }
      )
    ).toBe('/fanpage/workspace?fanpageId=7&tab=overview')
  })

  it('never routes staff-only users to student-only paths', () => {
    const paths = [
      notificationPath(
        { ...base, type: 'EVENT_CREATED', url: '/events/42', fanpageId: 3 },
        { isStaffOnly: true }
      ),
      notificationPath({ ...base, type: 'EVENT_CHECKOUT_AWARDED', url: '' }, { isStaffOnly: true }),
      notificationPath({ ...base, type: 'FANPAGE_REJECTED', url: '3' }, { isStaffOnly: true }),
    ]

    for (const dest of paths) {
      expect(dest).toBeTruthy()
      expect(dest).not.toMatch(/^\/(?:events|history|training-points|sv5t|fanpage\/\d+)/)
    }
  })

  it('supports explicit seed URLs and falls back sensibly when url is missing', () => {
    expect(notificationPath({ ...base, type: 'EVENT_CREATED', url: '/events/1' })).toBe('/events/1')
    expect(notificationPath({ ...base, type: 'EVENT_CHECKOUT_AWARDED', url: '/training-points' })).toBe(
      '/training-points'
    )
    expect(notificationPath({ ...base, type: 'EVENT_CHECKOUT_AWARDED', url: '/sv5t' })).toBe('/sv5t')
    expect(notificationPath({ ...base, type: 'EVENT_ABSENCE_ALERT', url: '/history' })).toBe('/history')
    expect(notificationPath({ ...base, type: 'EVENT_CHECKOUT_AWARDED', url: '' })).toBe(
      '/training-points'
    )
    expect(
      notificationPath({
        ...base,
        type: undefined,
        title: 'Điểm rèn luyện đã được cộng',
        message: 'Bạn nhận được 5 điểm rèn luyện từ sự kiện.',
        url: null,
      })
    ).toBe('/training-points')
  })
})
