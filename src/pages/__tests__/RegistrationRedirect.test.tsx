import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, it } from 'vitest'
import { RegistrationPage } from '../RegistrationPage'

it('returns old confirmation links to the event without showing a registration form', async () => {
  render(
    <MemoryRouter initialEntries={['/events/42/register']}>
      <Routes>
        <Route path="/events/:id/register" element={<RegistrationPage />} />
        <Route path="/events/:id" element={<p>Chi tiết sự kiện</p>} />
      </Routes>
    </MemoryRouter>
  )
  expect(await screen.findByText('Chi tiết sự kiện')).toBeInTheDocument()
  expect(screen.queryByText('Xác nhận đăng ký tham gia')).not.toBeInTheDocument()
})
