import React from 'react'
import { StaffProfileForm } from '@/features/auth'

export const StaffOnboardingPage: React.FC<{ forFanpageRegistration?: boolean }> = (props) => {
  return <StaffProfileForm {...props} />
}
