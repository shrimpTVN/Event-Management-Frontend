import { beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from '@/shared'
import { authService } from '../authService'
import { useAuthStore } from '../../store/authStore'
import { RoleEnum } from '../../types/auth.types'
import { educationCatalogService } from '@/shared/services/educationCatalogService'

vi.mock('@/shared', () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }))

const payload = {
  fullName: 'Nguyễn Văn A',
  studentId: ' b2300001 ',
  email: 'a@student.ctu.edu.vn',
  gender: 'MALE' as const,
  faculty: '7',
  major: '71',
  schoolId: 7,
  majorId: 71,
  className: 'DI23',
  academicYear: 'Khóa 49',
}

beforeEach(() => {
  vi.resetAllMocks()
  useAuthStore.setState({
    user: {
      id: '10',
      email: payload.email,
      name: 'Nguyễn Văn A',
      role: RoleEnum.STUDENT,
      roles: ['ROLE_STUDENT'],
      createdAt: '2026-01-01T00:00:00Z',
      isProfileComplete: false,
    },
    token: null,
    isAuthenticated: true,
  })
  vi.mocked(apiClient.get).mockResolvedValue({
    id: 7,
    isActive: true,
    majors: [{ id: 71, name: 'Ngành A', code: 'A', isActive: true }],
  })
  vi.mocked(apiClient.post).mockResolvedValue({
    email: payload.email,
    studentId: 'B2300001',
    majorId: 71,
    schoolId: 7,
    firstName: 'Văn A',
    lastName: 'Nguyễn',
    avatarUrl: null,
    role: 'STUDENT',
    roles: ['STUDENT'],
  })
})

it('calls POST /users/me/student-profile with studentId and omits avatarUrl when user has no avatar', async () => {
  const result = await authService.completeStudentProfile(payload)

  expect(apiClient.get).toHaveBeenCalledWith('/schools/7')
  expect(apiClient.post).toHaveBeenCalledWith('/users/me/student-profile', {
    firstName: 'Văn A',
    lastName: 'Nguyễn',
    gender: 'MALE',
    studentId: 'B2300001',
    kNumber: 49,
    majorId: 71,
    schoolId: 7,
  })
  const sentBody = vi.mocked(apiClient.post).mock.calls[0][1] as Record<string, unknown>
  expect(sentBody).not.toHaveProperty('avatarUrl')
  expect(sentBody).not.toHaveProperty('associationId')
  expect(result).toMatchObject({
    email: payload.email,
    studentId: 'B2300001',
    isProfileComplete: true,
  })
})

it('forwards existing avatarUrl when the authenticated user already has one', async () => {
  useAuthStore.setState((state) => ({
    ...state,
    user: state.user ? { ...state.user, avatarUrl: 'https://lh3.googleusercontent.com/a/photo' } : null,
  }))

  await authService.completeStudentProfile(payload)

  expect(apiClient.post).toHaveBeenCalledWith(
    '/users/me/student-profile',
    expect.objectContaining({
      avatarUrl: 'https://lh3.googleusercontent.com/a/photo',
    })
  )
})

it('rejects a major outside the selected school or a deactivated major', async () => {
  await expect(educationCatalogService.validateSelection(7, 81)).rejects.toThrow('không thuộc')
  vi.mocked(apiClient.get).mockResolvedValue({
    id: 7,
    isActive: true,
    majors: [{ id: 71, isActive: false }],
  })
  await expect(authService.completeStudentProfile(payload)).rejects.toThrow('không còn hoạt động')
  expect(apiClient.post).not.toHaveBeenCalled()
})

it('propagates save failures instead of marking an unsaved profile complete', async () => {
  vi.mocked(apiClient.post).mockRejectedValue(new Error('save failed'))
  await expect(authService.completeStudentProfile(payload)).rejects.toThrow('save failed')
})
