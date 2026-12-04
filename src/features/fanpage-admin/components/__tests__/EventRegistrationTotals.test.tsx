import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { EventRegistrationTotals } from '../EventRegistrationTotals'

it('shows total and both gender registrations together with configured quotas', () => {
  render(
    <EventRegistrationTotals
      event={{
        capacity: 100,
        registeredCount: 30,
        genderConstraint: true,
        maleQuantity: 40,
        femaleQuantity: 60,
        registeredMaleCount: 12,
        registeredFemaleCount: 18,
      }}
    />
  )
  const counts = screen.getByRole('group', { name: 'Số lượng đăng ký' })
  expect(counts).toHaveTextContent('30 / 100')
  expect(counts).toHaveTextContent('Nam 12/40')
  expect(counts).toHaveTextContent('Nữ 18/60')
})
it('hides the gender breakdown when the event does not restrict gender quotas', () => {
  render(
    <EventRegistrationTotals
      event={{ capacity: 100, registeredCount: 0, genderConstraint: false, registeredMaleCount: 0 }}
    />
  )
  const counts = screen.getByRole('group', { name: 'Số lượng đăng ký' })
  expect(counts).toHaveTextContent('0 / 100')
  expect(screen.queryByText(/^Nam /)).not.toBeInTheDocument()
  expect(screen.queryByText(/^Nữ /)).not.toBeInTheDocument()
  expect(screen.queryByText('Chưa có số liệu Nam/Nữ')).not.toBeInTheDocument()
})

it('retains configured quotas when gender counts cannot be loaded instead of inventing zeros', () => {
  render(
    <EventRegistrationTotals
      event={{
        capacity: 200,
        registeredCount: 1,
        genderConstraint: true,
        maleQuantity: 100,
        femaleQuantity: 100,
      }}
    />
  )
  expect(screen.getByRole('group', { name: 'Số lượng đăng ký' })).toHaveTextContent('1 / 200')
  expect(screen.getByText('Nam —/100')).toBeInTheDocument()
  expect(screen.getByText('Nữ —/100')).toBeInTheDocument()
  expect(screen.queryByText('Nam 0')).not.toBeInTheDocument()
  expect(screen.queryByText('Nữ 0')).not.toBeInTheDocument()
})

it('shows real zero counts for events with gender quotas', () => {
  render(
    <EventRegistrationTotals
      event={{
        capacity: 200,
        registeredCount: 0,
        genderConstraint: true,
        maleQuantity: 100,
        femaleQuantity: 100,
        registeredMaleCount: 0,
        registeredFemaleCount: 0,
      }}
    />
  )
  expect(screen.getByText('Nam 0/100')).toBeInTheDocument()
  expect(screen.getByText('Nữ 0/100')).toBeInTheDocument()
})
