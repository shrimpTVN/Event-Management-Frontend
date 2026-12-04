import { beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from '@/shared'
import { authService } from '../authService'
import { educationCatalogService } from '@/shared/services/educationCatalogService'
import { isStudentProfileComplete } from '../../utils/studentProfileContract'

vi.mock('@/shared', () => ({ apiClient: { get: vi.fn(), put: vi.fn(), post: vi.fn() } }))
const payload = {
  fullName: 'Nguyễn Văn A',
  studentId: ' b2300001 ',
  email: 'a@student.ctu.edu.vn',
  gender: 'MALE' as const,
  faculty: '7',
  major: '71',
  schoolId: 7,
  majorId: 71,
  academicYear: 'Khóa 49',
}
const saved = {
  email: payload.email,
  studentId: 'B2300001',
  kNumber: 49,
  majorId: 71,
  schoolId: 7,
  firstName: 'Văn A',
  lastName: 'Nguyễn',
  role: 'STUDENT',
  gender: 'MALE',
}
let existing: Record<string, unknown> | null
beforeEach(() => {
  vi.resetAllMocks()
  existing = null
  vi.mocked(apiClient.get).mockImplementation(async (url) =>
    url === '/users/me/profile'
      ? { email: payload.email, studentProfile: existing }
      : { id: 7, isActive: true, majors: [{ id: 71, name: 'Ngành A', code: 'A', isActive: true }] }
  )
  vi.mocked(apiClient.post).mockResolvedValue(saved)
  vi.mocked(apiClient.put).mockResolvedValue(saved)
})
it('creates a missing profile with normalized MSSV and the selected major', async () => {
  const user = await authService.completeStudentProfile(payload)
  expect(apiClient.post).toHaveBeenCalledWith(
    '/users/me/student-profile',
    expect.objectContaining({
      studentId: 'B2300001',
      majorId: 71,
      schoolId: 7,
      kNumber: 49,
    })
  )
  expect(apiClient.put).not.toHaveBeenCalled()
  expect(vi.mocked(apiClient.post).mock.calls[0][1]).not.toHaveProperty('associationId')
  expect(user.studentId).toBe('B2300001')
  expect(user.isProfileComplete).toBe(true)
})
it('updates an existing incomplete profile without posting or changing MSSV', async () => {
  existing = { studentId: 'B2300001', kNumber: null, majorId: null }
  await authService.completeStudentProfile(payload)
  expect(apiClient.put).toHaveBeenCalledWith(
    '/users/me/profile',
    expect.objectContaining({ majorId: 71, kNumber: 49 })
  )
  expect(vi.mocked(apiClient.put).mock.calls[0][1]).not.toHaveProperty('studentId')
  expect(apiClient.post).not.toHaveBeenCalled()
})
it('does not claim to save a different MSSV using the update API', async () => {
  existing = { studentId: 'B2300002' }
  await expect(authService.completeStudentProfile(payload)).rejects.toThrow('không thể thay đổi')
  expect(apiClient.put).not.toHaveBeenCalled()
  expect(apiClient.post).not.toHaveBeenCalled()
})
it('rejects a major outside the selected school or a deactivated major', async () => {
  await expect(educationCatalogService.validateSelection(7, 81)).rejects.toThrow('không thuộc')
  vi.mocked(apiClient.get).mockResolvedValue({
    id: 7,
    isActive: true,
    majors: [{ id: 71, isActive: false }],
  })
  await expect(authService.completeStudentProfile(payload)).rejects.toThrow('không còn hoạt động')
  expect(apiClient.put).not.toHaveBeenCalled()
  expect(apiClient.post).not.toHaveBeenCalled()
})
it('propagates failed profile lookup instead of guessing POST or PUT', async () => {
  vi.mocked(apiClient.get).mockImplementation(async (url) => {
    if (url === '/users/me/profile') throw new Error('network failed')
    return { id: 7, isActive: true, majors: [{ id: 71, isActive: true }] }
  })
  await expect(authService.completeStudentProfile(payload)).rejects.toThrow('network failed')
  expect(apiClient.post).not.toHaveBeenCalled()
})
it('propagates save conflicts without treating them as success or retrying PUT', async () => {
  const error = { response: { status: 409, data: { exceptionCode: 'STUDENT.002' } } }
  vi.mocked(apiClient.post).mockRejectedValue(error)
  await expect(authService.completeStudentProfile(payload)).rejects.toBe(error)
  expect(apiClient.put).not.toHaveBeenCalled()
})
it('rejects a success response that has not persisted the profile', async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ ...saved, studentId: null })
  await expect(authService.completeStudentProfile(payload)).rejects.toThrow('chưa xác nhận')
})
it('requires MSSV, cohort and major to consider the profile complete', () => {
  expect(isStudentProfileComplete({ studentId: 'B2300001' })).toBe(false)
  expect(isStudentProfileComplete({ ...saved, kNumber: 0 })).toBe(false)
  expect(isStudentProfileComplete(saved)).toBe(true)
})
