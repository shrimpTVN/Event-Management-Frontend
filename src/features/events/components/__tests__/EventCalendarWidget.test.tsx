import { afterEach, describe, it, expect, vi } from 'vitest'
import { cleanup, render, screen, fireEvent } from '@testing-library/react'
import { EventCalendarWidget } from '../EventCalendarWidget'
import type { RegisteredEventItem } from '@/features/registration-history'

afterEach(cleanup)

describe('EventCalendarWidget', () => {
  const initialMonth = new Date(2026, 9, 1) // October 2026

  it('renders correctly with empty registrations and displays NO dots', () => {
    const { container } = render(
      <EventCalendarWidget registeredEvents={[]} initialMonth={initialMonth} />
    )

    expect(screen.getByText('Tháng 10, 2026')).toBeInTheDocument()
    // No dots should exist in container
    const dots = container.querySelectorAll('[data-testid^="event-dot-"]')
    expect(dots.length).toBe(0)
  })

  it('renders dot ONLY on the date with a registered event', () => {
    const mockEvents: RegisteredEventItem[] = [
      {
        id: 'ev-1',
        eventId: 1,
        title: 'Hội thảo Trí tuệ Nhân tạo',
        dateHappen: '2026-10-25T08:00:00',
        status: 'UPCOMING',
        location: 'Hội trường Lớn',
        pointsCategory: 'ĐRL: +5',
        criteriaSv5t: 'Tiêu chuẩn 2',
        benefits: ['5 ĐRL'],
        extraBenefitsCount: 0,
        capacity: 100,
        registeredCount: 45,
        canCancel: true,
        canRequestAbsence: true,
        hasProof: false,
      },
    ]

    render(<EventCalendarWidget registeredEvents={mockEvents} initialMonth={initialMonth} />)

    // Dot on day 25 should be present
    const dot25 = screen.getByTestId('event-dot-25')
    expect(dot25).toBeInTheDocument()

    // No dot on day 8 or day 12 or day 23
    expect(screen.queryByTestId('event-dot-8')).toBeNull()
    expect(screen.queryByTestId('event-dot-12')).toBeNull()
    expect(screen.queryByTestId('event-dot-23')).toBeNull()
  })

  it('does NOT render dot for CANCELLED registrations', () => {
    const mockEvents: RegisteredEventItem[] = [
      {
        id: 'ev-2',
        eventId: 2,
        title: 'Sự kiện đã bị hủy tham gia',
        dateHappen: '2026-10-15T09:00:00',
        status: 'CANCELLED',
        location: 'Nhà thi đấu',
        pointsCategory: 'ĐRL: +3',
        criteriaSv5t: '',
        benefits: [],
        extraBenefitsCount: 0,
        capacity: 50,
        registeredCount: 10,
        canCancel: false,
        canRequestAbsence: false,
        hasProof: false,
      },
    ]

    render(<EventCalendarWidget registeredEvents={mockEvents} initialMonth={initialMonth} />)

    // Day 15 should NOT have a dot because registration is cancelled
    expect(screen.queryByTestId('event-dot-15')).toBeNull()
  })

  it('navigates between months when clicking previous and next buttons', () => {
    render(<EventCalendarWidget initialMonth={initialMonth} />)

    expect(screen.getByText('Tháng 10, 2026')).toBeInTheDocument()

    const nextBtn = screen.getByLabelText('Tháng sau')
    fireEvent.click(nextBtn)
    expect(screen.getByText('Tháng 11, 2026')).toBeInTheDocument()

    const prevBtn = screen.getByLabelText('Tháng trước')
    fireEvent.click(prevBtn)
    expect(screen.getByText('Tháng 10, 2026')).toBeInTheDocument()
  })

  it('calls onSelectDate when a date cell is clicked', () => {
    const onSelectDate = vi.fn()
    render(<EventCalendarWidget initialMonth={initialMonth} onSelectDate={onSelectDate} />)

    // Click day 20
    const day20 = screen.getByText('20')
    fireEvent.click(day20)

    expect(onSelectDate).toHaveBeenCalled()
    const calledDate: Date = onSelectDate.mock.calls[0][0]
    expect(calledDate.getDate()).toBe(20)
    expect(calledDate.getMonth()).toBe(9) // 0-indexed October
  })

  it('defaults to current month (today) when initialMonth is omitted', () => {
    const today = new Date()
    const expectedMonthLabel = `Tháng ${today.getMonth() + 1}, ${today.getFullYear()}`
    render(<EventCalendarWidget />)

    expect(screen.getByText(expectedMonthLabel)).toBeInTheDocument()
  })

  it('displays events for the clicked date in the agenda section with detail links', () => {
    const mockEvents: RegisteredEventItem[] = [
      {
        id: 'ev-1',
        eventId: 42,
        title: 'Hội thảo Trí tuệ Nhân tạo',
        startsAt: '2026-10-25T08:30:00',
        dateHappen: '2026-10-25T08:30:00',
        status: 'UPCOMING',
      },
    ]

    render(<EventCalendarWidget registeredEvents={mockEvents} initialMonth={initialMonth} />)

    fireEvent.click(screen.getByText('25'))

    expect(screen.getByText('Ngày 25/10')).toBeInTheDocument()
    const link = screen.getByRole('link', { name: /Hội thảo Trí tuệ Nhân tạo/i })
    expect(link).toHaveAttribute('href', '/events/42')
  })

  it('shows the "Hôm nay" button on another month and jumps back to current month', () => {
    const today = new Date()
    const pastMonth = new Date(today.getFullYear() - 1, 0, 1)
    const expectedCurrentLabel = `Tháng ${today.getMonth() + 1}, ${today.getFullYear()}`

    render(<EventCalendarWidget initialMonth={pastMonth} />)

    const todayBtn = screen.getByRole('button', { name: 'Hôm nay' })
    fireEvent.click(todayBtn)

    expect(screen.getByText(expectedCurrentLabel)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hôm nay' })).toBeNull()
  })

  it('shows upcoming registered events when selected date has none', () => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    const yyyy = tomorrow.getFullYear()
    const mm = String(tomorrow.getMonth() + 1).padStart(2, '0')
    const dd = String(tomorrow.getDate()).padStart(2, '0')

    const mockEvents: RegisteredEventItem[] = [
      {
        id: 'ev-up-1',
        eventId: 88,
        title: 'Workshop Thiết kế Giao diện',
        startsAt: `${yyyy}-${mm}-${dd}T14:00:00`,
        status: 'UPCOMING',
      },
    ]

    render(<EventCalendarWidget registeredEvents={mockEvents} />)

    expect(screen.getByText('Sắp diễn ra')).toBeInTheDocument()
    const link = screen.getByRole('link', { name: /Workshop Thiết kế Giao diện/i })
    expect(link).toHaveAttribute('href', '/events/88')
  })

  it('distinguishes past/completed vs upcoming dot tones and renders double dot for 2+ events', () => {
    const pastMonth = new Date(2025, 0, 1)
    const futureDate = new Date()
    futureDate.setDate(futureDate.getDate() + 2)
    const futureMonth = new Date(futureDate.getFullYear(), futureDate.getMonth(), 1)
    const futureIso = `${futureDate.getFullYear()}-${String(futureDate.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(futureDate.getDate()).padStart(2, '0')}T09:00:00`

    render(
      <EventCalendarWidget
        initialMonth={pastMonth}
        registeredEvents={[
          {
            id: 'p1',
            eventId: 10,
            title: 'Đã hoàn thành',
            startsAt: '2025-01-10T08:00:00',
            status: 'COMPLETED',
          },
          {
            id: 'p2',
            eventId: 11,
            title: 'Đã qua',
            startsAt: '2025-01-12T08:00:00',
            status: 'UPCOMING',
          },
        ]}
      />
    )

    expect(screen.getByTestId('event-dot-10')).toHaveAttribute('data-dot-tone', 'completed')
    expect(screen.getByTestId('event-dot-12')).toHaveAttribute('data-dot-tone', 'past')

    cleanup()
    render(
      <EventCalendarWidget
        initialMonth={futureMonth}
        registeredEvents={[
          { id: 'f1', eventId: 12, title: 'Sắp tới 1', startsAt: futureIso, status: 'UPCOMING' },
          { id: 'f2', eventId: 13, title: 'Sắp tới 2', startsAt: futureIso, status: 'UPCOMING' },
        ]}
      />
    )

    const multiDot = screen.getByTestId(`event-dot-${futureDate.getDate()}`)
    expect(multiDot).toHaveAttribute('data-dot-tone', 'upcoming')
    expect(multiDot).toHaveAttribute('data-event-count', '2')
  })

  it('renders adjacent-month upcoming dots when visible in the calendar grid', () => {
    const mockEvents: RegisteredEventItem[] = [
      {
        id: 'adj-1',
        eventId: 77,
        title: 'Sự kiện đầu tháng 11',
        startsAt: '2026-11-01T08:00:00',
        status: 'UPCOMING',
      },
    ]

    // Oct 2026 grid ends on Sunday Nov 1, 2026
    render(<EventCalendarWidget registeredEvents={mockEvents} initialMonth={initialMonth} />)
    expect(screen.getByTestId('adjacent-event-dot-2026-11-01')).toBeInTheDocument()
  })

  it('shows "Hôm nay" and "Sắp tới" quick return when selecting another date in current month', () => {
    const today = new Date()
    const currentMonthStart = new Date(today.getFullYear(), today.getMonth(), 1)
    const otherDay = today.getDate() === 1 ? 2 : 1
    const otherIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(otherDay).padStart(2, '0')}T08:00:00`
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + 1)
    const tomorrowIso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(tomorrow.getDate()).padStart(2, '0')}T09:00:00`

    render(
      <EventCalendarWidget
        initialMonth={currentMonthStart}
        registeredEvents={[
          { id: 'c1', eventId: 21, title: 'Sự kiện ngày khác', startsAt: otherIso, status: 'UPCOMING' },
          {
            id: 'c2',
            eventId: 22,
            title: 'Sự kiện ngày mai',
            startsAt: tomorrowIso,
            status: 'UPCOMING',
          },
        ]}
      />
    )

    fireEvent.click(screen.getAllByText(String(otherDay))[0])

    expect(screen.getByRole('button', { name: 'Hôm nay' })).toBeInTheDocument()
    const quickUpcomingBtn = screen.getByRole('button', { name: 'Sắp tới' })
    fireEvent.click(quickUpcomingBtn)

    expect(screen.getByText('Sắp diễn ra')).toBeInTheDocument()
    expect(screen.getByText('Ngày mai')).toBeInTheDocument()
  })

  it('always renders a 42-day grid across both 5-week and 6-week months', () => {
    render(<EventCalendarWidget initialMonth={new Date(2026, 10, 1)} />) // Nov 2026
    expect(screen.getByTestId('calendar-days-grid').querySelectorAll('button').length).toBe(42)

    cleanup()
    render(<EventCalendarWidget initialMonth={new Date(2026, 11, 1)} />) // Dec 2026
    expect(screen.getByTestId('calendar-days-grid').querySelectorAll('button').length).toBe(42)
  })

  it('renders a structured multi-event tooltip with header and separate list items', () => {
    const mockEvents: RegisteredEventItem[] = [
      {
        id: 't1',
        eventId: 101,
        title: 'Workshop Cloud Computing & DevOps',
        startsAt: '2026-10-25T08:30:00',
        status: 'UPCOMING',
      },
      {
        id: 't2',
        eventId: 102,
        title: 'Hội thảo Phỏng vấn Kỹ thuật',
        startsAt: '2026-10-25T14:00:00',
        status: 'UPCOMING',
      },
    ]

    render(<EventCalendarWidget registeredEvents={mockEvents} initialMonth={initialMonth} />)

    const day25Button = screen.getByText('25').closest('button')!
    fireEvent.focus(day25Button)

    const tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveTextContent('Ngày 25/10 · 2 sự kiện')
    const listItems = tooltip.querySelectorAll('li')
    expect(listItems).toHaveLength(2)
    expect(listItems[0]).toHaveTextContent('Workshop Cloud Computing & DevOps')
    expect(listItems[1]).toHaveTextContent('Hội thảo Phỏng vấn Kỹ thuật')
  })
})
