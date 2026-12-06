import React, { useEffect, useState } from 'react'
import type { AxiosError } from 'axios'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { STUDENT_ROLES, useAuthStore } from '@/features/auth'
import { profileService } from '@/features/profile/services/profileService'
import { registerQueryCacheClearer } from '@/shared/services/authRefresh'
import { getGoogleAuthConfig } from '@/shared/utils/env'

function AuthAvatarSync() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const user = useAuthStore((state) => state.user)
  const isStudent = Boolean(user && STUDENT_ROLES.includes(user.role))
  const isFanpageAdmin = Boolean(
    user && (user.role === 'FANPAGE_ADMIN' || user.role === 'ROLE_FANPAGE_ADMIN')
  )
  const canSync = Boolean(
    isAuthenticated &&
      user?.email &&
      user.isProfileComplete !== false &&
      (isStudent || isFanpageAdmin)
  )

  const { data } = useQuery({
    queryKey: isFanpageAdmin ? ['profile', 'me', user?.id, 'staff'] : ['my-profile', user?.email],
    queryFn: () => (isFanpageAdmin ? profileService.getMyStaffProfile() : profileService.getMyProfile()),
    enabled: canSync,
    retry: false,
    staleTime: 60_000,
  })

  useEffect(() => {
    if (!data?.avatarUrl || !user || data.avatarUrl === user.avatarUrl) return
    useAuthStore.getState().updateUser({
      avatarUrl: data.avatarUrl,
      ...(data.fullName ? { name: data.fullName } : {}),
    })
  }, [data?.avatarUrl, data?.fullName, user])

  return null
}

interface AppProvidersProps {
  children: React.ReactNode
}

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 422])

export const AppProviders: React.FC<AppProvidersProps> = ({ children }) => {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5, // 5 minutes
            retry: (failureCount, error) => {
              const status = (error as AxiosError | undefined)?.response?.status
              if (status && NON_RETRYABLE_STATUSES.has(status)) {
                return false
              }
              return failureCount < 1
            },
            refetchOnWindowFocus: false,
          },
        },
      })
  )

  useEffect(() => {
    return registerQueryCacheClearer(() => queryClient.clear())
  }, [queryClient])

  const googleAuth = getGoogleAuthConfig()
  const content = (
    <QueryClientProvider client={queryClient}>
      <AuthAvatarSync />
      {children}
    </QueryClientProvider>
  )

  return googleAuth.mode === 'ready' ? (
    <GoogleOAuthProvider clientId={googleAuth.clientId} locale="vi">
      {content}
    </GoogleOAuthProvider>
  ) : (
    content
  )
}
