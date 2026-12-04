import { createBrowserRouter, Navigate, useLocation } from 'react-router-dom'
import { PageShell, RootLayout } from '@/shared'
import { AuthGuard, GuestRoute, RoleHomeRedirect } from '@/features/auth/components/AuthGuard'
import { STAFF_ROLES, ADMIN_ROLES, STUDENT_ROLES } from '@/features/auth/types/auth.types'
import { HomePage } from '../pages/HomePage'
import { EventDetailPage } from '../pages/EventDetailPage'
import { RegistrationPage } from '../pages/RegistrationPage'
import { CertificatePage } from '../pages/CertificatePage'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { VerifyOtpPage } from '../pages/VerifyOtpPage'
import { StudentOnboardingPage } from '../pages/StudentOnboardingPage'
import { StaffOnboardingPage } from '../pages/StaffOnboardingPage'
import { StaffFanpageHubPage } from '../pages/StaffFanpageHubPage'
import { FanpageRegistrationPage } from '../pages/FanpageRegistrationPage'
import { FanpageAdminPage } from '../pages/FanpageAdminPage'
import { SuperAdminPage } from '../pages/SuperAdminPage'
import { ProfilePage } from '../pages/ProfilePage'
import { EventHistoryPage } from '../pages/EventHistoryPage'
import { FanpageDetailPage } from '../pages/FanpageDetailPage'
import { TrainingPointsPage } from '../pages/TrainingPointsPage'
import { Sv5tPage } from '../pages/Sv5tPage'
import { SearchPage } from '../pages/SearchPage'
import { SavedEventsPage } from '../pages/SavedEventsPage'
import { NotificationsPage } from '../pages/NotificationsPage'
import { NotFoundPage } from '../pages/NotFoundPage'

function LegacyFanpageHubRedirect() {
  const location = useLocation()
  return (
    <Navigate
      to={`/my-fanpages${location.search}${location.hash}`}
      state={location.state}
      replace
    />
  )
}

export const appRoutes = [
  {
    // Root layout: bao toàn bộ app → TopProgressBar hiện ở MỌI route
    element: <RootLayout />,
    children: [
      // 1. Standalone Authentication & Onboarding Routes
      {
        path: '/login',
        element: (
          <GuestRoute>
            <LoginPage />
          </GuestRoute>
        ),
      },
      {
        path: '/register',
        element: (
          <GuestRoute>
            <RegisterPage />
          </GuestRoute>
        ),
      },
      {
        path: '/verify-otp',
        element: (
          <GuestRoute allowWithPendingRegistration>
            <VerifyOtpPage />
          </GuestRoute>
        ),
      },
      {
        path: '/onboarding/student',
        element: (
          <AuthGuard audience="student">
            <StudentOnboardingPage />
          </AuthGuard>
        ),
      },
      {
        path: '/onboarding/staff',
        element: (
          <AuthGuard audience="staff">
            <StaffOnboardingPage />
          </AuthGuard>
        ),
      },
      {
        path: '/my-fanpages',
        element: (
          <AuthGuard
            allowedRoles={[...STAFF_ROLES, ...STUDENT_ROLES]}
            disallowedRoles={ADMIN_ROLES}
            roleRedirectPath="/"
          >
            <StaffFanpageHubPage />
          </AuthGuard>
        ),
      },
      {
        path: '/staff/fanpages',
        element: <LegacyFanpageHubRedirect />,
      },
      {
        path: '/register/fanpage/profile',
        element: (
          <AuthGuard
            allowedRoles={[...STAFF_ROLES, ...STUDENT_ROLES]}
            disallowedRoles={ADMIN_ROLES}
            roleRedirectPath="/"
          >
            <StaffOnboardingPage forFanpageRegistration />
          </AuthGuard>
        ),
      },
      {
        path: '/register/fanpage',
        element: (
          <AuthGuard
            allowedRoles={[...STAFF_ROLES, ...STUDENT_ROLES]}
            disallowedRoles={ADMIN_ROLES}
            roleRedirectPath="/"
          >
            <FanpageRegistrationPage />
          </AuthGuard>
        ),
      },
      {
        path: '/admin',
        element: (
          <AuthGuard allowedRoles={ADMIN_ROLES} roleRedirectPath="/login">
            <SuperAdminPage />
          </AuthGuard>
        ),
      },
      {
        path: '/super-admin',
        element: (
          <AuthGuard allowedRoles={ADMIN_ROLES} roleRedirectPath="/login">
            <SuperAdminPage />
          </AuthGuard>
        ),
      },
      {
        path: '/fanpage/admin',
        element: (
          <AuthGuard
            allowedRoles={[...STAFF_ROLES, ...STUDENT_ROLES]}
            disallowedRoles={ADMIN_ROLES}
            roleRedirectPath="/"
          >
            <FanpageAdminPage />
          </AuthGuard>
        ),
      },
      {
        path: '/fanpage/workspace',
        element: (
          <AuthGuard
            allowedRoles={[...STAFF_ROLES, ...STUDENT_ROLES]}
            disallowedRoles={ADMIN_ROLES}
            roleRedirectPath="/"
          >
            <FanpageAdminPage />
          </AuthGuard>
        ),
      },
      {
        path: '/fanpage/manage',
        element: (
          <AuthGuard
            allowedRoles={[...STAFF_ROLES, ...STUDENT_ROLES]}
            disallowedRoles={ADMIN_ROLES}
            roleRedirectPath="/"
          >
            <FanpageAdminPage />
          </AuthGuard>
        ),
      },
      {
        path: '/admin/fanpage',
        element: (
          <AuthGuard
            allowedRoles={[...STAFF_ROLES, ...STUDENT_ROLES]}
            disallowedRoles={ADMIN_ROLES}
            roleRedirectPath="/"
          >
            <FanpageAdminPage />
          </AuthGuard>
        ),
      },
      {
        path: '/fanpage-admin',
        element: <Navigate to="/fanpage/workspace" replace />,
      },
      {
        path: '/dashboard',
        element: (
          <AuthGuard>
            <RoleHomeRedirect />
          </AuthGuard>
        ),
      },
      {
        path: '/dang-nhap',
        element: (
          <GuestRoute>
            <LoginPage />
          </GuestRoute>
        ),
      },
      {
        path: '/dang-ky',
        element: (
          <GuestRoute>
            <RegisterPage />
          </GuestRoute>
        ),
      },
      {
        path: '/dang-ky-fanpage',
        element: (
          <AuthGuard
            allowedRoles={[...STAFF_ROLES, ...STUDENT_ROLES]}
            disallowedRoles={ADMIN_ROLES}
            roleRedirectPath="/"
          >
            <FanpageRegistrationPage />
          </AuthGuard>
        ),
      },

      // 2. Application Routes (Wrapped in PageShell with Top Navbar & Main Container)
      {
        path: '/',
        element: (
          <AuthGuard audience="student">
            <PageShell />
          </AuthGuard>
        ),
        children: [
          {
            index: true,
            element: <HomePage />,
          },
          {
            path: 'profile',
            element: (
              <AuthGuard>
                <ProfilePage />
              </AuthGuard>
            ),
          },
          {
            path: 'events',
            element: <SearchPage />,
          },
          {
            path: 'events/search',
            element: <SearchPage />,
          },
          {
            path: 'search',
            element: <SearchPage />,
          },
          {
            path: 'events/:id',
            element: <EventDetailPage />,
          },
          {
            path: 'events/:id/register',
            element: (
              <AuthGuard>
                <RegistrationPage />
              </AuthGuard>
            ),
          },
          {
            path: 'checkin',
            element: <Navigate to="/history" replace />,
          },
          {
            path: 'certificate',
            element: (
              <AuthGuard>
                <CertificatePage />
              </AuthGuard>
            ),
          },
          {
            path: 'history',
            element: (
              <AuthGuard>
                <EventHistoryPage />
              </AuthGuard>
            ),
          },
          {
            path: 'notifications',
            element: (
              <AuthGuard>
                <NotificationsPage />
              </AuthGuard>
            ),
          },
          {
            path: 'thong-bao',
            element: <Navigate to="/notifications" replace />,
          },
          {
            path: 'saved',
            element: (
              <AuthGuard>
                <SavedEventsPage />
              </AuthGuard>
            ),
          },
          {
            path: 'events/saved',
            element: (
              <AuthGuard>
                <SavedEventsPage />
              </AuthGuard>
            ),
          },
          {
            path: 'training-points',
            element: (
              <AuthGuard>
                <TrainingPointsPage />
              </AuthGuard>
            ),
          },
          {
            path: 'drl',
            element: (
              <AuthGuard>
                <TrainingPointsPage />
              </AuthGuard>
            ),
          },
          {
            path: 'sv5t',
            element: (
              <AuthGuard>
                <Sv5tPage />
              </AuthGuard>
            ),
          },
          {
            path: 'sinh-vien-5-tot',
            element: (
              <AuthGuard>
                <Sv5tPage />
              </AuthGuard>
            ),
          },
          {
            path: 'fanpage',
            element: <FanpageDetailPage />,
          },
          {
            path: 'fanpage/:id',
            element: <FanpageDetailPage />,
          },
          {
            path: 'fanpages/:id',
            element: <FanpageDetailPage />,
          },
          {
            path: '*',
            element: <NotFoundPage />,
          },
        ],
      },
    ], // end RootLayout children
  }, // end RootLayout route
]

export const router = createBrowserRouter(appRoutes)
